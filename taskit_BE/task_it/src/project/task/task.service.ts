import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { userSelect } from '../../common/selects';
import {
  applyOrder,
  lockLists,
  nextPosition,
  orderWith,
  renumber,
} from '../../common/ordering';
import { ProjectAccessService } from '../project-access.service';
import { UpdateTaskDto } from './task.dto';
import { KnowledgeService } from '../../knowledge/knowledge.service';

@Injectable()
export class TaskService {
  constructor(
    private prisma: PrismaService,
    private projectAccess: ProjectAccessService,
    private knowledge: KnowledgeService,
  ) {}

  async findAll(stageId: number, userId: number) {
    await this.projectAccess.assertStageMember(userId, stageId);
    return this.prisma.task.findMany({
      where: { stageId },
      orderBy: { position: 'asc' },
      include: { assignees: { select: userSelect } },
    });
  }

  async findOne(id: number, userId: number) {
    await this.projectAccess.assertTaskMember(userId, id);
    return this.prisma.task.findUnique({
      where: { id },
      include: {
        assignees: { select: userSelect },
        comments: {
          orderBy: { createdAt: 'asc' },
          include: {
            author: { select: userSelect },
            mentions: { select: userSelect },
          },
        },
      },
    });
  }

  async create(
    stageId: number,
    title: string,
    description: string | undefined,
    userId: number,
  ) {
    await this.projectAccess.assertStageMember(userId, stageId);
    const created = await this.prisma.$transaction(async (tx) => {
      await lockLists(tx, 'task', [stageId]);
      return tx.task.create({
        data: {
          stageId,
          title,
          description,
          position: await nextPosition(tx, 'task', stageId),
        },
      });
    });
    this.knowledge.scheduleReindexTask(created.id); // keep the AI search index current
    return created;
  }

  async update(id: number, data: UpdateTaskDto, userId: number) {
    const projectId = await this.projectAccess.assertTaskMember(userId, id);
    const { assigneeIds, dueDate, ...rest } = data;
    if (assigneeIds)
      await this.projectAccess.assertAllMembers(projectId, assigneeIds);

    const updated = await this.prisma.task.update({
      where: { id },
      data: {
        ...rest,
        ...(dueDate !== undefined
          ? { dueDate: dueDate === null ? null : new Date(dueDate) }
          : {}),
        ...(assigneeIds
          ? {
              assignees: {
                set: assigneeIds.map((memberId) => ({ id: memberId })),
              },
            }
          : {}),
      },
      include: { assignees: { select: userSelect } },
    });
    this.knowledge.scheduleReindexTask(id);
    return updated;
  }

  /** Move a task to `stageId` at `position`, re-indexing both affected stages. */
  async move(id: number, stageId: number, position: number, userId: number) {
    const fromProject = await this.projectAccess.assertTaskMember(userId, id);
    const toProject = await this.projectAccess.assertStageMember(
      userId,
      stageId,
    );
    if (fromProject !== toProject) {
      throw new BadRequestException('Cannot move a task to another project');
    }
    const task = await this.prisma.task.findUniqueOrThrow({
      where: { id },
      select: { stageId: true },
    });

    const moved = await this.prisma.$transaction(async (tx) => {
      await lockLists(tx, 'task', [task.stageId, stageId]);
      // Re-read inside the lock: a concurrent move may have changed the task's stage.
      const { stageId: fromStageId } = await tx.task.findUniqueOrThrow({
        where: { id },
        select: { stageId: true },
      });
      if (fromStageId !== task.stageId) {
        await lockLists(tx, 'task', [fromStageId]);
      }
      const { ids, index } = await orderWith(tx, 'task', stageId, id, position);
      if (fromStageId !== stageId) {
        await tx.task.update({ where: { id }, data: { stageId } });
      }
      await applyOrder(tx, 'task', ids);
      if (fromStageId !== stageId) await renumber(tx, 'task', fromStageId);
      return { id, stageId, position: index };
    });
    // The indexed text mentions the task's stage, so a change of stage needs a re-index.
    if (task.stageId !== stageId) this.knowledge.scheduleReindexTask(id);
    return moved;
  }

  async delete(id: number, userId: number) {
    const projectId = await this.projectAccess.assertTaskMember(userId, id);
    const { stageId } = await this.prisma.task.findUniqueOrThrow({
      where: { id },
      select: { stageId: true },
    });
    const deleted = await this.prisma.$transaction(async (tx) => {
      await lockLists(tx, 'task', [stageId]);
      const removed = await tx.task.delete({ where: { id } });
      await renumber(tx, 'task', stageId);
      return removed;
    });
    // Its search-index rows went with it (cascade); drop the in-memory copy too.
    this.knowledge.forgetProject(projectId);
    return deleted;
  }
}
