import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ProjectAccessService } from '../project-access.service';
import { CreateDrawingDto, UpdateDrawingDto } from './drawing.dto';

@Injectable()
export class DrawingService {
  constructor(
    private prisma: PrismaService,
    private projectAccess: ProjectAccessService,
  ) {}

  async findAllForProject(projectId: number, userId: number) {
    await this.projectAccess.assertProjectMember(userId, projectId);
    return this.prisma.drawing.findMany({
      where: { projectId },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async findOne(id: number, userId: number) {
    await this.projectAccess.assertDrawingMember(userId, id);
    return this.prisma.drawing.findUnique({ where: { id } });
  }

  async create(dto: CreateDrawingDto, userId: number) {
    await this.projectAccess.assertProjectMember(userId, dto.projectId);
    return this.prisma.drawing.create({
      data: { projectId: dto.projectId, name: dto.name },
    });
  }

  async update(id: number, dto: UpdateDrawingDto, userId: number) {
    await this.projectAccess.assertDrawingMember(userId, id);
    return this.prisma.drawing.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.data !== undefined ? { data: dto.data as object } : {}),
      },
    });
  }

  async delete(id: number, userId: number) {
    await this.projectAccess.assertDrawingMember(userId, id);
    return this.prisma.drawing.delete({ where: { id } });
  }
}
