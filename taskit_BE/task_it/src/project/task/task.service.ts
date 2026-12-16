import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ProjectAccessService } from '../project-access.service';
import { UpdateTaskDto } from './task.dto';
import { KnowledgeService } from '../../knowledge/knowledge.service';

const userSelect = { id: true, name: true, email: true };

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
    const count = await this.prisma.task.count({ where: { stageId } });

    const created = await this.prisma.task.create({
      data: {
        stageId,
        title,
        description,
        position: count,
      },
    });
    this.knowledge.scheduleReindexTask(created.id); // keep the AI search index current
    return created;
  }

  async update(id: number, data: UpdateTaskDto, userId: number) {
    await this.projectAccess.assertTaskMember(userId, id);
    const { assigneeIds, dueDate, ...rest } = data;

    const updated = await this.prisma.task.update({
      where: { id },
      data: {
        ...rest,
        ...(dueDate !== undefined
          ? { dueDate: dueDate === null ? null : new Date(dueDate) }
          : {}),
        ...(assigneeIds
          ? { assignees: { set: assigneeIds.map((memberId) => ({ id: memberId })) } }
          : {}),
      },
      include: { assignees: { select: userSelect } },
    });
    this.knowledge.scheduleReindexTask(id);
    return updated;
  }

  /** Move a task to `stageId` at `position`, re-indexing both affected stages. */
  async move(id: number, stageId: number, position: number, userId: number) {
    await this.projectAccess.assertTaskMember(userId, id);
    await this.projectAccess.assertStageMember(userId, stageId);

    const [task, target] = await Promise.all([
      this.prisma.task.findUniqueOrThrow({
        where: { id },
        select: { stageId: true, stage: { select: { section: { select: { projectId: true } } } } },
      }),
      this.prisma.stage.findUniqueOrThrow({
        where: { id: stageId },
        select: { section: { select: { projectId: true } } },
      }),
    ]);
    if (task.stage.section.projectId !== target.section.projectId) {
      throw new BadRequestException('Cannot move a task to another project');
    }

    const moved = await this.prisma.$transaction(async (tx) => {
      const targetTasks = await tx.task.findMany({
        where: { stageId, NOT: { id } },
        orderBy: { position: 'asc' },
        select: { id: true },
      });
      const index = Math.max(0, Math.min(position, targetTasks.length));
      const ordered = targetTasks.map((t) => t.id);
      ordered.splice(index, 0, id);

      await tx.task.update({ where: { id }, data: { stageId } });
      await Promise.all(
        ordered.map((taskId, i) =>
          tx.task.update({ where: { id: taskId }, data: { position: i } }),
        ),
      );

      if (task.stageId !== stageId) {
        const sourceTasks = await tx.task.findMany({
          where: { stageId: task.stageId },
          orderBy: { position: 'asc' },
          select: { id: true },
        });
        await Promise.all(
          sourceTasks.map((t, i) =>
            tx.task.update({ where: { id: t.id }, data: { position: i } }),
          ),
        );
      }
      return { id, stageId, position: index };
    });
    // The indexed text mentions the task's stage, so a change of stage needs a re-index.
    if (task.stageId !== stageId) this.knowledge.scheduleReindexTask(id);
    return moved;
  }

  async delete(id: number, userId: number) {
    await this.projectAccess.assertTaskMember(userId, id);
    return this.prisma.task.delete({
      where: { id },
    });
  }
}
