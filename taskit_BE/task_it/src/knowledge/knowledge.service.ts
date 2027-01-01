import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'crypto';
import { RateWindow } from '../common/rate-window';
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

const REINDEX_DEBOUNCE_MS = 3000;
/** Tasks handled per flush (their chunks go out in batched requests of up to 100 texts). */
const MAX_TASKS_PER_FLUSH = 50;
/** Texts one project may send for embedding per hour; the rest wait for the next hour. */
const embedBudget = new RateWindow(400, 60 * 60_000);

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
  /** Tasks whose index is out of date, waiting for the next flush. */
  private readonly dirty = new Set<number>();
  private flushTimer?: NodeJS.Timeout;
  private flushing: Promise<unknown> = Promise.resolve();
  private pausedUntil = 0;
  /** Consecutive failed attempts per task, for the retry backoff. */
  private readonly failures = new Map<number, number>();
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

  /** Brings one task's index up to date now (goes through the same queue as edits). */
  async reindexTask(taskId: number) {
    this.dirty.add(taskId);
    await this.flush();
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

  /**
   * Saves one task's new chunks (with their vectors) and removes the outdated ones.
   *
   * Embedding takes seconds, and the task or a comment may change or be deleted meanwhile, so
   * only chunks that are still exactly what the task looks like NOW are inserted. Otherwise a
   * comment deleted during the call (or an older text) could be put back into the index.
   */
  private async applyPlan(
    { projectId, taskId, removeIds, toAdd }: TaskPlan,
    vectors: number[][],
  ) {
    const current = await this.desiredChunks(taskId);
    const stillWanted = new Set(
      (current?.chunks ?? []).map((c) =>
        keyOf({ ...c, contentHash: this.hash(c.content) }),
      ),
    );
    const rows = toAdd
      .map((c, i) => ({ c, vector: vectors[i] }))
      .filter(({ c }) => stillWanted.has(keyOf(c)));

    await this.prisma
      .$transaction([
        this.prisma.knowledgeChunk.deleteMany({
          where: { id: { in: removeIds } },
        }),
        this.prisma.knowledgeChunk.createMany({
          data: rows.map(({ c, vector }) => ({
            projectId,
            taskId,
            sourceType: c.sourceType,
            sourceId: c.sourceId,
            ordinal: c.ordinal,
            content: c.content,
            contentHash: c.contentHash,
            embeddingModel: this.embeddings.model,
            embedding: vector,
          })),
        }),
      ])
      .catch((error: { code?: string }) => {
        // The task was deleted between the check and the insert: nothing to index.
        if (error?.code !== 'P2003') throw error;
      });

    this.cache.delete(projectId);
    return { added: rows.length, removed: removeIds.length };
  }

  /**
   * Called whenever a task or comment changes. Fire-and-forget: saving a task must never fail
   * or slow down because of the AI index.
   *
   * Changed tasks go into one shared queue that is flushed a few seconds later with a single
   * batched embedding request for all of them (one request per task used to let any member
   * burn through the app-wide quota). Flushes run one at a time, so two re-indexes of the same
   * task can never overlap and put old text back.
   */
  scheduleReindexTask(taskId: number) {
    this.dirty.add(taskId);
    this.scheduleFlush(REINDEX_DEBOUNCE_MS);
  }

  private scheduleFlush(delayMs: number) {
    if (this.flushTimer) return;
    this.flushTimer = setTimeout(() => {
      this.flushTimer = undefined;
      this.flush().catch((error) =>
        this.logger.warn(`Index update failed: ${(error as Error).message}`),
      );
    }, delayMs);
  }

  /** Processes the queue. Concurrent calls wait for the running flush, then run again. */
  private async flush(): Promise<void> {
    const previous = this.flushing;
    const run = previous.then(() => this.flushOnce());
    this.flushing = run.catch(() => undefined);
    return run;
  }

  private async flushOnce() {
    if (Date.now() < this.pausedUntil) {
      this.scheduleFlush(this.pausedUntil - Date.now());
      return;
    }
    const ids = [...this.dirty].slice(0, MAX_TASKS_PER_FLUSH);
    ids.forEach((id) => this.dirty.delete(id));
    if (this.dirty.size) this.scheduleFlush(REINDEX_DEBOUNCE_MS);
    if (!ids.length) return;

    const plans: TaskPlan[] = [];
    for (const id of ids) {
      const plan = await this.planTask(id);
      if (!plan) continue; // task deleted; its rows went with it (cascade)
      // Outdated text leaves the index BEFORE the (slow, fallible) embedding call: if that
      // fails, the new text is just "not searchable yet", never "still the old version".
      if (plan.removeIds.length) {
        await this.prisma.knowledgeChunk.deleteMany({
          where: { id: { in: plan.removeIds } },
        });
        this.cache.delete(plan.projectId);
        plan.removeIds = [];
      }
      if (!plan.toAdd.length) continue;
      // Per-project cap on embedded texts, so one project can't use up the shared quota.
      if (!embedBudget.isLimited(String(plan.projectId))) {
        plan.toAdd.forEach(() => embedBudget.hit(String(plan.projectId)));
        plans.push(plan);
      } else {
        this.retryLater([id], 'project hourly embedding budget reached');
      }
    }
    if (!plans.length) return;

    let vectors: number[][];
    try {
      vectors = await this.embeddings.embed(
        plans.flatMap((p) => p.toAdd.map((c) => c.content)),
      );
    } catch (error) {
      const message = (error as Error).message;
      // A daily quota won't come back for a while; don't keep hammering the API.
      if (/per day|daily/i.test(message))
        this.pausedUntil = Date.now() + 60 * 60_000;
      this.retryLater(
        plans.map((p) => p.taskId),
        message,
      );
      return;
    }
    let offset = 0;
    for (const plan of plans) {
      await this.applyPlan(
        plan,
        vectors.slice(offset, (offset += plan.toAdd.length)),
      );
      this.failures.delete(plan.taskId);
    }
  }

  /** Puts tasks back in the queue with a growing delay (1, 2, 4 ... up to 30 minutes). */
  private retryLater(taskIds: number[], reason: string) {
    let worst = 0;
    for (const id of taskIds) {
      const attempts = (this.failures.get(id) ?? 0) + 1;
      this.failures.set(id, attempts);
      worst = Math.max(worst, attempts);
      this.dirty.add(id);
    }
    const delay = Math.min(60_000 * 2 ** (worst - 1), 30 * 60_000);
    this.logger.warn(
      `Index update for ${taskIds.length} task(s) postponed ${Math.round(delay / 1000)}s: ${reason}`,
    );
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = undefined;
    }
    this.scheduleFlush(delay);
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
    // Same for comments: a comment deleted a moment ago must not be quoted either.
    const commentIds = [
      ...new Set(
        candidates
          .filter((h) => h.sourceType === 'comment')
          .map((h) => h.sourceId),
      ),
    ];
    const liveComments = new Set(
      commentIds.length
        ? (
            await this.prisma.comment.findMany({
              where: { id: { in: commentIds } },
              select: { id: true },
            })
          ).map((c) => c.id)
        : [],
    );
    const isLive = (h: (typeof candidates)[number]) =>
      alive.has(h.taskId) &&
      (h.sourceType !== 'comment' || liveComments.has(h.sourceId));
    const live = candidates.filter(isLive);
    if (live.length < candidates.length) {
      this.cache.delete(projectId); // reload without the deleted content next time
    }
    return live.slice(0, k);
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
