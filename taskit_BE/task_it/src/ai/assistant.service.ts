import {
  ConflictException,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import {
  AIMessage,
  BaseMessage,
  HumanMessage,
  ToolMessage,
} from '@langchain/core/messages';
import { Command } from '@langchain/langgraph';
import { PostgresSaver } from '@langchain/langgraph-checkpoint-postgres';
import { Pool } from 'pg';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectAccessService } from '../project/project-access.service';
import { TaskService } from '../project/task/task.service';
import { CommentService } from '../project/comment/comment.service';
import { Action, ProposedAction } from './actions';
import { AiLimiter } from './ai-limiter';
import { toAiException } from './ai-errors';
import { UsageService, UsageTracker } from './usage.service';
import { buildAssistantGraph, ToolOutcome } from './assistant-graph';
import { loadSnapshot } from './assistant-tools';
import { KnowledgeService } from '../knowledge/knowledge.service';

interface Thread {
  userId: number;
  projectId: number;
  touchedAt: number;
  /** Proposal ids the graph is currently waiting on (empty when not paused). */
  pending: Set<string>;
}

export type ChatResult =
  | { threadId: string; status: 'done'; reply: string }
  | {
      threadId: string;
      status: 'awaiting_approval';
      reply: string;
      proposals: ProposedAction[];
    };

const THREAD_TTL_MS = 6 * 60 * 60 * 1000;

@Injectable()
export class AssistantService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AssistantService.name);

  /**
   * LEARNING NOTE - the checkpointer stores each thread's graph state.
   * PostgresSaver keeps it in the database (its own tables, created by setup()), so a
   * conversation survives restarts and works across several server instances. That matters
   * for the approval step: "approve" may be handled by a different instance than "chat".
   */
  private checkpointer!: PostgresSaver;

  constructor(
    private prisma: PrismaService,
    private projectAccess: ProjectAccessService,
    private taskService: TaskService,
    private commentService: CommentService,
    private limiter: AiLimiter,
    private knowledge: KnowledgeService,
    private usage: UsageService,
  ) {}

  async onModuleInit() {
    // Its own small pool (pg's default is 10), kept separate so assistant state writes
    // can't starve the main app, and small so the total stays inside free-tier Postgres limits.
    this.checkpointer = new PostgresSaver(
      new Pool({
        connectionString: process.env.DATABASE_URL,
        max: Number(process.env.CHECKPOINT_POOL_SIZE) || 2,
      }),
    );
    await this.checkpointer.setup(); // creates the checkpoint tables on first run
  }

  async onModuleDestroy() {
    await this.checkpointer?.end();
  }

  /** Threads are bound to the user and project that created them; nobody else can touch them. */
  private async getThread(
    threadId: string,
    userId: number,
    projectId: number,
  ): Promise<Thread> {
    // Expired conversations are removed lazily (cheap indexed delete).
    await this.prisma.aiThread
      .deleteMany({
        where: { touchedAt: { lt: new Date(Date.now() - THREAD_TTL_MS) } },
      })
      .catch(() => undefined);
    const row = await this.prisma.aiThread.findUnique({
      where: { id: threadId },
    });
    if (!row || row.userId !== userId || row.projectId !== projectId) {
      throw new NotFoundException(
        'This conversation has expired. Start a new one.',
      );
    }
    return {
      userId: row.userId,
      projectId: row.projectId,
      touchedAt: Date.now(),
      pending: new Set(row.pending),
    };
  }

  private async saveThread(id: string, thread: Thread) {
    const data = {
      userId: thread.userId,
      projectId: thread.projectId,
      pending: [...thread.pending],
      touchedAt: new Date(),
    };
    await this.prisma.aiThread.upsert({
      where: { id },
      create: { id, ...data },
      update: data,
    });
  }

  private graphFor(projectId: number, userId: number) {
    return buildAssistantGraph({
      checkpointer: this.checkpointer,
      loadSnapshot: () => loadSnapshot(this.prisma, projectId),
      // A few facts about the project so the scope guard can judge what is on topic for it.
      projectBrief: async () => {
        const [project, snapshot] = await Promise.all([
          this.prisma.project.findUnique({
            where: { id: projectId },
            select: { name: true, description: true },
          }),
          loadSnapshot(this.prisma, projectId),
        ]);
        const titles = snapshot.tasks
          .slice(0, 12)
          .map((t) => t.title)
          .join('; ');
        return `Name: ${project?.name}
Description: ${project?.description ?? '-'}
Sample task titles: ${titles || '-'}`;
      },
      // Always scoped to THIS project: the model cannot choose another project to search.
      searchKnowledge: (query) => this.knowledge.search(projectId, query),
      runAction: (action) => this.runAction(projectId, userId, action),
    });
  }

  /** Turn a finished or paused run into the response the UI needs. */
  private toResult(
    threadId: string,
    result: { messages: BaseMessage[]; __interrupt__?: { value: unknown }[] },
    thread: Thread,
  ): ChatResult {
    const lastAi = [...result.messages]
      .reverse()
      .find((m) => m instanceof AIMessage);
    const reply = lastAi?.text?.trim() ?? '';

    const interrupt = result.__interrupt__?.[0];
    if (interrupt) {
      const proposals = (interrupt.value as { proposals: ProposedAction[] })
        .proposals;
      thread.pending = new Set(proposals.map((p) => p.id));
      return { threadId, status: 'awaiting_approval', reply, proposals };
    }
    thread.pending = new Set();
    return { threadId, status: 'done', reply: reply || 'Done.' };
  }

  /**
   * A user message. Starts a new thread (conversation) or continues one. The graph runs until
   * it either answers or reaches the approval step and pauses.
   */
  async chat(
    projectId: number,
    userId: number,
    message: string,
    threadId?: string,
  ) {
    await this.projectAccess.assertProjectMember(userId, projectId);
    await this.limiter.consume(userId);
    await this.usage.assertWithinBudget(userId);

    let id = threadId;
    let thread: Thread;
    try {
      if (!id) throw new Error('new');
      thread = await this.getThread(id, userId, projectId);
    } catch {
      id = randomUUID();
      thread = { userId, projectId, touchedAt: Date.now(), pending: new Set() };
      await this.saveThread(id, thread);
    }
    if (thread.pending.size > 0) {
      // The model is waiting for tool results; a new user message would corrupt the thread.
      throw new ConflictException(
        'Approve or decline the pending changes first.',
      );
    }

    // Counts the real tokens of every model call made during this request.
    const tracker = new UsageTracker();
    try {
      const result = await this.graphFor(projectId, userId).invoke(
        { messages: [new HumanMessage(message)] },
        {
          configurable: { thread_id: id },
          recursionLimit: 20,
          callbacks: [tracker],
        },
      );
      const out = this.toResult(id, result, thread);
      await this.saveThread(id, thread);
      return out;
    } catch (error) {
      this.logger.error(`chat failed: ${(error as Error).message}`);
      throw toAiException(error);
    } finally {
      await this.usage.record(userId, tracker);
    }
  }

  /** The user's decision on a paused run: which proposals to apply. Everything else is declined. */
  async resume(
    projectId: number,
    userId: number,
    threadId: string,
    approvedIds: string[],
  ) {
    await this.projectAccess.assertProjectMember(userId, projectId);
    const thread = await this.getThread(threadId, userId, projectId);
    if (thread.pending.size === 0) {
      throw new ConflictException('There are no pending changes to approve.');
    }
    if (approvedIds.some((id) => !thread.pending.has(id))) {
      throw new BadRequestException('Unknown change id.');
    }
    await this.limiter.consume(userId);
    await this.usage.assertWithinBudget(userId);

    const pendingIds = [...thread.pending];
    const tracker = new UsageTracker();
    try {
      const result = await this.graphFor(projectId, userId).invoke(
        new Command({ resume: { approvedIds } }),
        {
          configurable: { thread_id: threadId },
          recursionLimit: 20,
          callbacks: [tracker],
        },
      );

      // Report what happened to each proposal, from the tool messages the graph produced.
      const results: Record<
        string,
        { ok: boolean; declined: boolean; message: string }
      > = {};
      for (const m of result.messages) {
        if (m instanceof ToolMessage && pendingIds.includes(m.tool_call_id)) {
          const kind = (m.artifact as ToolOutcome | undefined)?.kind;
          results[m.tool_call_id] = {
            ok: kind === 'applied',
            declined: kind === 'declined',
            message: m.text,
          };
        }
      }
      const out = this.toResult(threadId, result, thread);
      await this.saveThread(threadId, thread);
      return { ...out, results };
    } catch (error) {
      this.logger.error(`resume failed: ${(error as Error).message}`);
      throw toAiException(error);
    } finally {
      await this.usage.record(userId, tracker);
    }
  }

  /**
   * Executes ONE approved action through the same services the normal UI uses, so all the
   * usual permission checks apply. Ids are re-checked against the project here as well.
   */
  private async runAction(
    projectId: number,
    userId: number,
    action: Action,
  ): Promise<string> {
    await this.projectAccess.assertProjectMember(userId, projectId);
    // The services re-check access and members; this adds "must be in THIS project".
    const snapshot = await loadSnapshot(this.prisma, projectId);
    const taskIds = new Set(snapshot.tasks.map((t) => t.id));
    const needStage = (id: number) => {
      if (!snapshot.stages.has(id))
        throw new Error(`Stage ${id} is not in this project`);
    };
    const needTask = (id: number) => {
      if (!taskIds.has(id))
        throw new Error(`Task ${id} is not in this project`);
    };
    const toDate = (d: string) => new Date(`${d}T00:00:00.000Z`);

    switch (action.type) {
      case 'create_task': {
        needStage(action.stageId);
        const row = await this.taskService.create(
          action.stageId,
          action.title,
          action.description,
          userId,
        );
        const extra = {
          ...(action.priority ? { priority: action.priority } : {}),
          ...(action.dueDate
            ? { dueDate: toDate(action.dueDate).toISOString() }
            : {}),
        };
        if (Object.keys(extra).length > 0)
          await this.taskService.update(row.id, extra, userId);
        return `created "${row.title}"`;
      }
      case 'update_task': {
        needTask(action.taskId);
        const { type: _type, taskId, dueDate, ...rest } = action; // eslint-disable-line @typescript-eslint/no-unused-vars
        await this.taskService.update(
          taskId,
          {
            ...rest,
            ...(dueDate !== undefined
              ? {
                  dueDate:
                    dueDate === null ? null : toDate(dueDate).toISOString(),
                }
              : {}),
          },
          userId,
        );
        return `updated task ${taskId}`;
      }
      case 'move_task': {
        needTask(action.taskId);
        needStage(action.stageId);
        // A large position means "end of the stage"; the service clamps it.
        await this.taskService.move(
          action.taskId,
          action.stageId,
          100000,
          userId,
        );
        return `moved task ${action.taskId}`;
      }
      case 'add_comment': {
        needTask(action.taskId);
        await this.commentService.create(action.taskId, userId, action.content);
        return `commented on task ${action.taskId}`;
      }
    }
  }
}
