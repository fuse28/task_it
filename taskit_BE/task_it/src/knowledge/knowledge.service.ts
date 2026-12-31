import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { chunkText } from './chunking';
import { EmbeddingsService, RELEVANCE_THRESHOLD } from './embeddings.service';

export interface KnowledgeHit {
  taskId: number;
  sourceType: string;
  sourceId: number;
  content: string;
  score: number;
}

interface CachedChunk {
  taskId: number;
  sourceType: string;
  sourceId: number;
  content: string;
  vector: Float32Array;
}

/** What has to change in the index for one task: rows to delete and chunks to embed and add. */
interface TaskPlan {
  projectId: number;
  taskId: number;
  removeIds: number[];
  toAdd: (DesiredChunk & { contentHash: string })[];
}

interface DesiredChunk {
  sourceType: 'task' | 'comment';
  sourceId: number;
  ordinal: number;
  content: string;
}

const REINDEX_DEBOUNCE_MS = 2000;

const keyOf = (c: {
  sourceType: string;
  sourceId: number;
  ordinal: number;
  contentHash: string;
}) => `${c.sourceType}:${c.sourceId}:${c.ordinal}:${c.contentHash}`;

/**
 * LEARNING NOTE - the "vector store".
 * It does three jobs:
 *   1. INDEX   - turn task/comment text into chunks, embed them, save them (KnowledgeChunk).
 *   2. SYNC    - re-index when the text changes, so answers are never based on stale data.
 *   3. SEARCH  - embed the question, compare with every chunk, return the closest ones.
 * Search is a plain loop over vectors (a dot product each). That is fast enough for the size of
 * a project board; at larger scale you would let pgvector or another vector database do it.
 */
@Injectable()
export class KnowledgeService {
  private readonly logger = new Logger(KnowledgeService.name);
  private readonly cache = new Map<number, CachedChunk[]>(); // projectId -> loaded vectors
  private readonly timers = new Map<number, NodeJS.Timeout>();
  private readonly projectIndexing = new Map<number, Promise<unknown>>();

  constructor(
    private prisma: PrismaService,
    private embeddings: EmbeddingsService,
  ) {}

  private hash(content: string) {
    return createHash('sha1')
      .update(`${this.embeddings.model}\n${content}`)
      .digest('hex');
  }

  /** Everything searchable about one task, already split into chunks. */
  private async desiredChunks(taskId: number) {
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      select: {
        id: true,
        title: true,
        description: true,
        priority: true,
        labels: true,
        dueDate: true,
        stage: {
          select: {
            title: true,
            section: { select: { projectId: true, title: true } },
          },
        },
        comments: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            content: true,
            createdAt: true,
            author: { select: { name: true, email: true } },
          },
        },
      },
    });
    if (!task) return null;

    const chunks: DesiredChunk[] = [];
    // Each chunk starts with a short header naming its task. Without it a chunk like
    // "we agreed on option B" has no context and would be impossible to retrieve or cite.
    const taskHeader = `Task #${task.id} "${task.title}"`;
    const facts = [
      `in ${task.stage.section.title} / ${task.stage.title}`,
      task.priority !== 'none' ? `priority ${task.priority}` : '',
      task.labels.length ? `labels ${task.labels.join(', ')}` : '',
      task.dueDate ? `due ${task.dueDate.toISOString().slice(0, 10)}` : '',
    ].filter(Boolean);
    const body = [facts.join(', '), task.description ?? '']
      .filter(Boolean)
      .join('\n\n');
    const pieces = chunkText(body);
    (pieces.length ? pieces : ['']).forEach((piece, ordinal) => {
      chunks.push({
        sourceType: 'task',
        sourceId: task.id,
        ordinal,
        content: piece ? `${taskHeader}\n${piece}` : taskHeader,
      });
    });

    for (const comment of task.comments) {
      const who = comment.author.name || comment.author.email;
      const header = `Comment on task #${task.id} "${task.title}" by ${who} (${comment.createdAt
        .toISOString()
        .slice(0, 10)})`;
      chunkText(comment.content).forEach((piece, ordinal) => {
        chunks.push({
          sourceType: 'comment',
          sourceId: comment.id,
          ordinal,
          content: `${header}\n${piece}`,
        });
      });
    }
    return { projectId: task.stage.section.projectId, chunks };
  }

  /**
   * Bring the index of one task up to date. Unchanged chunks are kept (so we do not pay to
   * re-embed them), changed or removed ones are replaced.
   */
  async reindexTask(taskId: number) {
    const plan = await this.planTask(taskId);
    if (!plan) return { added: 0, removed: 0 }; // task deleted; rows are removed by cascade
    const vectors = await this.embeddings.embed(
      plan.toAdd.map((c) => c.content),
    );
    return this.applyPlan(plan, vectors);
  }

  /** Works out what changed for one task, without calling the embedding API yet. */
  private async planTask(taskId: number): Promise<TaskPlan | null> {
    const desired = await this.desiredChunks(taskId);
    if (!desired) return null;

    const withHash = desired.chunks.map((c) => ({
      ...c,
      contentHash: this.hash(c.content),
    }));
    const existing = await this.prisma.knowledgeChunk.findMany({
      where: { taskId },
      select: {
        id: true,
        sourceType: true,
        sourceId: true,
        ordinal: true,
        contentHash: true,
        embeddingModel: true,
      },
    });

    const wanted = new Set(withHash.map(keyOf));
    const have = new Set(
      existing
        .filter((e) => e.embeddingModel === this.embeddings.model)
        .map(keyOf),
    );

    const removeIds = existing
      .filter(
        (e) =>
          e.embeddingModel !== this.embeddings.model || !wanted.has(keyOf(e)),
      )
      .map((e) => e.id);
    const toAdd = withHash.filter((c) => !have.has(keyOf(c)));
    return { projectId: desired.projectId, taskId, removeIds, toAdd };
  }

  /** Saves one task's new chunks (with their vectors) and removes the outdated ones. */
  private async applyPlan(
    { projectId, taskId, removeIds, toAdd }: TaskPlan,
    vectors: number[][],
  ) {
    await this.prisma.$transaction([
      this.prisma.knowledgeChunk.deleteMany({
        where: { id: { in: removeIds } },
      }),
      this.prisma.knowledgeChunk.createMany({
        data: toAdd.map((c, i) => ({
          projectId,
          taskId,
          sourceType: c.sourceType,
          sourceId: c.sourceId,
          ordinal: c.ordinal,
          content: c.content,
          contentHash: c.contentHash,
          embeddingModel: this.embeddings.model,
          embedding: vectors[i],
        })),
      }),
    ]);

    this.cache.delete(projectId);
    return { added: toAdd.length, removed: removeIds.length };
  }

  /**
   * Called whenever a task or comment changes. Fire-and-forget: saving a task must never fail
   * or slow down because of the AI index. Rapid edits are merged by a short debounce.
   */
  scheduleReindexTask(taskId: number) {
    const pending = this.timers.get(taskId);
    if (pending) clearTimeout(pending);
    this.timers.set(
      taskId,
      setTimeout(() => {
        this.timers.delete(taskId);
        this.reindexTask(taskId).catch((error) =>
          this.logger.warn(
            `Reindex of task ${taskId} failed: ${(error as Error).message}`,
          ),
        );
      }, REINDEX_DEBOUNCE_MS),
    );
  }

  /**
   * Index every task in a project (used the first time, and as a manual "rebuild").
   * All new chunks are embedded together, up to 100 per API request, instead of one request per
   * task: a 300-task project costs a few requests, not 300 (the free tier allows ~100 a minute).
   */
  async reindexProject(projectId: number) {
    const tasks = await this.prisma.task.findMany({
      where: { stage: { section: { projectId } } },
      select: { id: true },
    });
    const plans: TaskPlan[] = [];
    for (const { id } of tasks) {
      const plan = await this.planTask(id);
      if (plan) plans.push(plan);
    }
    const vectors = await this.embeddings.embed(
      plans.flatMap((p) => p.toAdd.map((c) => c.content)),
    );
    let added = 0;
    let removed = 0;
    let offset = 0;
    for (const plan of plans) {
      const result = await this.applyPlan(
        plan,
        vectors.slice(offset, (offset += plan.toAdd.length)),
      );
      added += result.added;
      removed += result.removed;
    }
    this.logger.log(
      `Indexed project ${projectId}: ${tasks.length} tasks, +${added} -${removed} chunks`,
    );
    return { tasks: tasks.length, added, removed };
  }

  /** First use in a project: build the index once (concurrent callers share the same work). */
  private async ensureIndexed(projectId: number) {
    const count = await this.prisma.knowledgeChunk.count({
      where: { projectId, embeddingModel: this.embeddings.model },
    });
    if (count > 0) return;
    let running = this.projectIndexing.get(projectId);
    if (!running) {
      running = this.reindexProject(projectId).finally(() =>
        this.projectIndexing.delete(projectId),
      );
      this.projectIndexing.set(projectId, running);
    }
    await running;
  }

  private async load(projectId: number): Promise<CachedChunk[]> {
    const cached = this.cache.get(projectId);
    if (cached) return cached;
    const rows = await this.prisma.knowledgeChunk.findMany({
      where: { projectId, embeddingModel: this.embeddings.model },
      select: {
        taskId: true,
        sourceType: true,
        sourceId: true,
        content: true,
        embedding: true,
      },
    });
    const chunks = rows.map((r) => ({
      ...r,
      vector: Float32Array.from(r.embedding),
    }));
    this.cache.set(projectId, chunks);
    return chunks;
  }

  /**
   * Semantic search inside ONE project. The projectId filter is what keeps projects apart:
   * a chunk from another project can never be returned.
   * Scores are cosine similarity (-1..1); see RELEVANCE_THRESHOLD for what counts as relevant.
   */
  async search(
    projectId: number,
    query: string,
    k = 6,
    minScore = RELEVANCE_THRESHOLD,
  ): Promise<KnowledgeHit[]> {
    await this.ensureIndexed(projectId);
    const [queryVector] = await this.embeddings.embed([query], 'query');
    const chunks = await this.load(projectId);

    const scored: KnowledgeHit[] = [];
    for (const chunk of chunks) {
      let score = 0;
      for (let i = 0; i < queryVector.length; i++)
        score += queryVector[i] * chunk.vector[i];
      if (score >= minScore) {
        scored.push({
          taskId: chunk.taskId,
          sourceType: chunk.sourceType,
          sourceId: chunk.sourceId,
          content: chunk.content,
          score,
        });
      }
    }
    scored.sort((a, b) => b.score - a.score);

    // The cached vectors can briefly outlive their source (a task deleted on its own or with its
    // stage, section or project). Only return passages whose task still exists, so deleted
    // content (which may have been deleted *because* it was sensitive) is never quoted.
    const candidates = scored.slice(0, k * 3);
    const alive = new Set(
      (
        await this.prisma.task.findMany({
          where: { id: { in: [...new Set(candidates.map((h) => h.taskId))] } },
          select: { id: true },
        })
      ).map((t) => t.id),
    );
    if (alive.size < new Set(candidates.map((h) => h.taskId)).size) {
      this.cache.delete(projectId); // reload without the deleted tasks next time
    }
    return candidates.filter((h) => alive.has(h.taskId)).slice(0, k);
  }

  /** Drops the cached vectors of a project, e.g. after a task was deleted. */
  forgetProject(projectId: number) {
    this.cache.delete(projectId);
  }

  /** Removes a deleted comment from the index right away instead of after the re-index delay. */
  async removeComment(commentId: number, projectId: number) {
    await this.prisma.knowledgeChunk.deleteMany({
      where: { sourceType: 'comment', sourceId: commentId },
    });
    this.cache.delete(projectId);
  }
}
