import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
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
    if (project.ownerId !== null && project.ownerId !== userId) {
      throw new ForbiddenException('Only the project owner can do this');
    }
    return projectId;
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

  /** Assignees and @mentions must be people on the project, not any account in the system. */
  async assertAllMembers(projectId: number, userIds: number[]) {
    const unique = [...new Set(userIds)];
    if (unique.length === 0) return;
    const found = await this.prisma.user.count({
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
