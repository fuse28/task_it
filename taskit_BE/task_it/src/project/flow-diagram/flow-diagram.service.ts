import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ProjectAccessService } from '../project-access.service';
import { CreateFlowDiagramDto, UpdateFlowDiagramDto } from './flow-diagram.dto';

/**
 * The editor maps over `nodes` and `edges` and reads each node's id, position and data, so a
 * saved diagram of any other shape crashed the page for every member. Only the shape the
 * editor relies on is checked; the rest of each node is the editor's own business.
 */
function assertDiagramData(data: unknown) {
  const isObj = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v);
  const ok =
    isObj(data) &&
    Array.isArray(data.nodes) &&
    Array.isArray(data.edges) &&
    data.nodes.length <= 5_000 &&
    data.edges.length <= 10_000 &&
    data.nodes.every(
      (n) =>
        isObj(n) &&
        typeof n.id === 'string' &&
        isObj(n.position) &&
        typeof n.position.x === 'number' &&
        typeof n.position.y === 'number' &&
        (n.data === undefined ||
          (isObj(n.data) &&
            (n.data.points === undefined ||
              (Array.isArray(n.data.points) &&
                n.data.points.length <= 1_000 &&
                n.data.points.every(
                  (p) =>
                    Array.isArray(p) &&
                    p.length === 2 &&
                    typeof p[0] === 'number' &&
                    typeof p[1] === 'number',
                ))))),
    ) &&
    data.edges.every(
      (e) =>
        isObj(e) &&
        typeof e.id === 'string' &&
        typeof e.source === 'string' &&
        typeof e.target === 'string',
    );
  if (!ok) throw new BadRequestException('The diagram data is not valid.');
}

@Injectable()
export class FlowDiagramService {
  constructor(
    private prisma: PrismaService,
    private projectAccess: ProjectAccessService,
  ) {}

  async findAllForProject(projectId: number, userId: number) {
    await this.projectAccess.assertProjectMember(userId, projectId);
    return this.prisma.flowDiagram.findMany({
      where: { projectId },
      orderBy: { updatedAt: 'desc' },
      // Summaries only: the list never needs the (possibly multi-MB) board data.
      select: {
        id: true,
        projectId: true,
        name: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  async findOne(id: number, userId: number) {
    await this.projectAccess.assertFlowDiagramMember(userId, id);
    return this.prisma.flowDiagram.findUnique({ where: { id } });
  }

  async create(dto: CreateFlowDiagramDto, userId: number) {
    await this.projectAccess.assertProjectMember(userId, dto.projectId);
    return this.prisma.flowDiagram.create({
      data: { projectId: dto.projectId, name: dto.name },
    });
  }

  async update(id: number, dto: UpdateFlowDiagramDto, userId: number) {
    await this.projectAccess.assertFlowDiagramMember(userId, id);
    if (dto.data !== undefined) assertDiagramData(dto.data);
    const data = {
      ...(dto.name !== undefined ? { name: dto.name } : {}),
      ...(dto.data !== undefined ? { data: dto.data as object } : {}),
    };
    if (dto.data !== undefined && dto.baseUpdatedAt) {
      // Compare-and-set on updatedAt: only saves on top of the version the editor had.
      const saved = await this.prisma.flowDiagram.updateMany({
        where: { id, updatedAt: new Date(dto.baseUpdatedAt) },
        data,
      });
      if (saved.count === 0) {
        throw new ConflictException({
          message:
            'Someone else changed this diagram while you were editing. Reload the page to see their changes; your latest edits were not saved.',
          code: 'BOARD_CHANGED',
        });
      }
      return this.prisma.flowDiagram.findUniqueOrThrow({ where: { id } });
    }
    return this.prisma.flowDiagram.update({ where: { id }, data });
  }

  async delete(id: number, userId: number) {
    await this.projectAccess.assertFlowDiagramMember(userId, id);
    return this.prisma.flowDiagram.delete({ where: { id } });
  }
}
