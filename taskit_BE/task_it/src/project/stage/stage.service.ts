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
    return this.prisma.$transaction(async (tx) => {
      await lockLists(tx, 'stage', [sectionId]);
      return tx.stage.create({
        data: {
          sectionId,
          title,
          position: await nextPosition(tx, 'stage', sectionId),
        },
      });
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
    const { sectionId } = await this.prisma.stage.findUniqueOrThrow({
      where: { id },
      select: { sectionId: true },
    });
    return this.prisma.$transaction(async (tx) => {
      await lockLists(tx, 'stage', [sectionId]);
      const { ids, index } = await orderWith(
        tx,
        'stage',
        sectionId,
        id,
        position,
      );
      await applyOrder(tx, 'stage', ids);
      return { id, position: index };
    });
  }

  async delete(id: number, userId: number) {
    await this.projectAccess.assertStageMember(userId, id);
    const { sectionId } = await this.prisma.stage.findUniqueOrThrow({
      where: { id },
      select: { sectionId: true },
    });
    return this.prisma.$transaction(async (tx) => {
      await lockLists(tx, 'stage', [sectionId]);
      const deleted = await tx.stage.delete({ where: { id } });
      await renumber(tx, 'stage', sectionId);
      return deleted;
    });
  }
}
