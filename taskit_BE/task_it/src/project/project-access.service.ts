import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../../generated/prisma';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Every "can this user touch X?" check. Each one finds the project that X belongs to, checks
 * that the user is on that project's team, and returns the project id.
 * A missing item and someone else's item both answer 404, so ids cannot be probed.
 */
@Injectable()
export class ProjectAccessService {
  constructor(private prisma: PrismaService) {}

  async assertProjectMember(userId: number, projectId: number) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, team: { some: { id: userId } } },
      select: { id: true },
    });
    if (!project) throw new NotFoundException('Project not found');
    return projectId;
  }

  /**
   * Owner-only actions: rename/delete the project, manage invitations, remove other members.
   * A project whose owner account is gone (ownerId null) falls back to any member.
   */
  async assertProjectOwner(userId: number, projectId: number) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, team: { some: { id: userId } } },
      select: { ownerId: true },
    });
    if (!project) throw new NotFoundException('Project not found');
    const ownerId = project.ownerId ?? (await this.claimOwner(projectId));
    if (ownerId !== userId) {
      throw new ForbiddenException('Only the project owner can do this');
    }
    return projectId;
  }

  /**
   * An owner-less project (from before owners existed, or whose owner account is gone) gets the
   * longest-standing member as owner, the same rule the migration used. Deterministic, so the
   * first member to click something can't grab it.
   */
  private async claimOwner(projectId: number) {
    const [first] = await this.prisma.user.findMany({
      where: { projects: { some: { id: projectId } } },
      orderBy: { id: 'asc' },
      select: { id: true },
      take: 1,
    });
    if (!first) return null;
    await this.prisma.project.updateMany({
      where: { id: projectId, ownerId: null },
      data: { ownerId: first.id },
    });
    const { ownerId } = await this.prisma.project.findUniqueOrThrow({
      where: { id: projectId },
      select: { ownerId: true },
    });
    return ownerId;
  }

  async assertSectionMember(userId: number, sectionId: number) {
    const section = await this.prisma.section.findUnique({
      where: { id: sectionId },
      select: { projectId: true },
    });
    return this.check(userId, section?.projectId, 'Section');
  }

  async assertStageMember(userId: number, stageId: number) {
    const stage = await this.prisma.stage.findUnique({
      where: { id: stageId },
      select: { section: { select: { projectId: true } } },
    });
    return this.check(userId, stage?.section.projectId, 'Stage');
  }

  async assertTaskMember(userId: number, taskId: number) {
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      select: {
        stage: { select: { section: { select: { projectId: true } } } },
      },
    });
    return this.check(userId, task?.stage.section.projectId, 'Task');
  }

  async assertFlowDiagramMember(userId: number, flowDiagramId: number) {
    const diagram = await this.prisma.flowDiagram.findUnique({
      where: { id: flowDiagramId },
      select: { projectId: true },
    });
    return this.check(userId, diagram?.projectId, 'Flow diagram');
  }

  async assertDrawingMember(userId: number, drawingId: number) {
    const drawing = await this.prisma.drawing.findUnique({
      where: { id: drawingId },
      select: { projectId: true },
    });
    return this.check(userId, drawing?.projectId, 'Drawing');
  }

  /**
   * Runs a change to who is on a project, who owns it, or who is assigned in it, while holding
   * a lock on the project row. Checks made inside `change` then can't be overtaken by a
   * concurrent change (e.g. transferring ownership to someone who is leaving at that moment).
   */
  async withMembershipLock<T>(
    projectId: number,
    change: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<unknown[]>`
        SELECT 1 FROM "public"."Project" WHERE "id" = ${projectId} FOR UPDATE`;
      if (locked.length === 0) throw new NotFoundException('Project not found');
      return change(tx);
    });
  }

  /** Assignees and @mentions must be people on the project, not any account in the system. */
  async assertAllMembers(
    projectId: number,
    userIds: number[],
    db: Prisma.TransactionClient = this.prisma,
  ) {
    const unique = [...new Set(userIds)];
    if (unique.length === 0) return;
    const found = await db.user.count({
      where: { id: { in: unique }, projects: { some: { id: projectId } } },
    });
    if (found !== unique.length) {
      throw new BadRequestException(
        'Only project members can be assigned or mentioned',
      );
    }
  }

  private async check(
    userId: number,
    projectId: number | undefined,
    label: string,
  ) {
    if (projectId === undefined)
      throw new NotFoundException(`${label} not found`);
    return this.assertProjectMember(userId, projectId);
  }
}
