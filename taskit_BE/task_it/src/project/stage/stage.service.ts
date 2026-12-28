import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { userSelect } from '../../common/selects';
import { ProjectAccessService } from '../project-access.service';
import { UpdateTitleDto } from '../../common/dto';

@Injectable()
export class StageService {
  constructor(
    private prisma: PrismaService,
    private projectAccess: ProjectAccessService,
  ) {}

  async findAll(sectionId: number, userId: number) {
    await this.projectAccess.assertSectionMember(userId, sectionId);
    return this.prisma.stage.findMany({
      where: { sectionId },
      orderBy: { position: 'asc' },
      include: {
        tasks: {
          orderBy: { position: 'asc' },
          include: { assignees: { select: userSelect } },
        },
      },
    });
  }

  async create(sectionId: number, title: string, userId: number) {
    await this.projectAccess.assertSectionMember(userId, sectionId);
    const count = await this.prisma.stage.count({ where: { sectionId } });

    return this.prisma.stage.create({
      data: {
        sectionId,
        title,
        position: count,
      },
    });
  }

  async update(id: number, data: UpdateTitleDto, userId: number) {
    await this.projectAccess.assertStageMember(userId, id);
    return this.prisma.stage.update({
      where: { id },
      data: { ...(data.title !== undefined ? { title: data.title } : {}) },
    });
  }

  /** Reorder a stage inside its section, re-indexing its siblings. */
  async move(id: number, position: number, userId: number) {
    await this.projectAccess.assertStageMember(userId, id);
    const stage = await this.prisma.stage.findUniqueOrThrow({
      where: { id },
      select: { sectionId: true },
    });
    return this.prisma.$transaction(async (tx) => {
      const siblings = await tx.stage.findMany({
        where: { sectionId: stage.sectionId, NOT: { id } },
        orderBy: { position: 'asc' },
        select: { id: true },
      });
      const ordered = siblings.map((s) => s.id);
      ordered.splice(Math.min(position, ordered.length), 0, id);
      await Promise.all(
        ordered.map((stageId, i) =>
          tx.stage.update({ where: { id: stageId }, data: { position: i } }),
        ),
      );
      return { id, position: ordered.indexOf(id) };
    });
  }

  async delete(id: number, userId: number) {
    await this.projectAccess.assertStageMember(userId, id);
    return this.prisma.stage.delete({
      where: { id },
    });
  }
}
