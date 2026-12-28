import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { userSelect } from '../../common/selects';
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
    const count = await this.prisma.section.count({
      where: { projectId },
    });

    return this.prisma.section.create({
      data: {
        title,
        projectId,
        position: count,
      },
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
    await this.projectAccess.assertSectionMember(userId, id);
    const section = await this.prisma.section.findUniqueOrThrow({
      where: { id },
      select: { projectId: true },
    });
    return this.prisma.$transaction(async (tx) => {
      const siblings = await tx.section.findMany({
        where: { projectId: section.projectId, NOT: { id } },
        orderBy: { position: 'asc' },
        select: { id: true },
      });
      const ordered = siblings.map((s) => s.id);
      ordered.splice(Math.min(position, ordered.length), 0, id);
      await Promise.all(
        ordered.map((sectionId, i) =>
          tx.section.update({
            where: { id: sectionId },
            data: { position: i },
          }),
        ),
      );
      return { id, position: ordered.indexOf(id) };
    });
  }

  async delete(id: number, userId: number) {
    await this.projectAccess.assertSectionMember(userId, id);
    return this.prisma.section.delete({
      where: { id },
    });
  }
}
