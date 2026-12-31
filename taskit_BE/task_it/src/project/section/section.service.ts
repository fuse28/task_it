import { Injectable } from '@nestjs/common';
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
import { UpdateTitleDto } from '../../common/dto';

@Injectable()
export class SectionService {
  constructor(
    private prisma: PrismaService,
    private projectAccess: ProjectAccessService,
  ) {}

  async findAll(projectId: number, userId: number) {
    await this.projectAccess.assertProjectMember(userId, projectId);
    return this.prisma.section.findMany({
      where: { projectId },
      orderBy: { position: 'asc' },
      include: {
        stages: {
          orderBy: { position: 'asc' },
          include: {
            tasks: {
              orderBy: { position: 'asc' },
              include: { assignees: { select: userSelect } },
            },
          },
        },
      },
    });
  }

  async create(projectId: number, title: string, userId: number) {
    await this.projectAccess.assertProjectMember(userId, projectId);
    return this.prisma.$transaction(async (tx) => {
      await lockLists(tx, 'section', [projectId]);
      return tx.section.create({
        data: {
          title,
          projectId,
          position: await nextPosition(tx, 'section', projectId),
        },
      });
    });
  }

  async update(id: number, data: UpdateTitleDto, userId: number) {
    await this.projectAccess.assertSectionMember(userId, id);
    return this.prisma.section.update({
      where: { id },
      data: { ...(data.title !== undefined ? { title: data.title } : {}) },
    });
  }

  /** Reorder a section inside its project, re-indexing its siblings. */
  async move(id: number, position: number, userId: number) {
    const projectId = await this.projectAccess.assertSectionMember(userId, id);
    return this.prisma.$transaction(async (tx) => {
      await lockLists(tx, 'section', [projectId]);
      const { ids, index } = await orderWith(
        tx,
        'section',
        projectId,
        id,
        position,
      );
      await applyOrder(tx, 'section', ids);
      return { id, position: index };
    });
  }

  async delete(id: number, userId: number) {
    const projectId = await this.projectAccess.assertSectionMember(userId, id);
    return this.prisma.$transaction(async (tx) => {
      await lockLists(tx, 'section', [projectId]);
      const deleted = await tx.section.delete({ where: { id } });
      await renumber(tx, 'section', projectId);
      return deleted;
    });
  }
}
