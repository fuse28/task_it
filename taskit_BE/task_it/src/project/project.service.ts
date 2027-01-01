import {
  ForbiddenException,
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../../generated/prisma';
import { nameKey } from '../common/validation';
import { PrismaService } from '../prisma/prisma.service';
import { userSelect } from '../common/selects';
import { CreateProjectDto, UpdateProjectDto } from './project.dto';
import { ProjectAccessService } from './project-access.service';
import { projectSlug, slugify } from '../common/slug';

/** Advisory-lock namespace for "project names of user N" (ordering uses 4). */
const NAME_LOCK_SPACE = 6;

@Injectable()
export class ProjectService {
  constructor(
    private prisma: PrismaService,
    private projectAccess: ProjectAccessService,
  ) {}

  /**
   * Names are unique among the projects ONE person is on, not across all users: two people can
   * each have a "Website". (URLs carry the project id, so equal names never collide there.)
   * Compared by nameKey, so "Website", "WEBSITE", a full-width "Ｗebsite" or one with a hidden
   * zero-width space all count as the same name.
   *
   * Runs `write` under a per-user lock after the check, so two requests at the same moment
   * can't both pass the check and create the same name twice.
   */
  private withNameFree<T>(
    userId: number,
    name: string,
    exceptId: number | undefined,
    write: (tx: Prisma.TransactionClient) => Promise<T>,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${NAME_LOCK_SPACE}::int, ${userId}::int)`;
      const mine = await tx.project.findMany({
        where: {
          team: { some: { id: userId } },
          ...(exceptId ? { NOT: { id: exceptId } } : {}),
        },
        select: { name: true },
      });
      const key = nameKey(name);
      if (mine.some((p) => nameKey(p.name) === key)) {
        throw new BadRequestException(
          `You already have a project named "${name}"`,
        );
      }
      return write(tx);
    });
  }

  async createProject(dto: CreateProjectDto, creatorId: number) {
    const project = await this.withNameFree(
      creatorId,
      dto.name,
      undefined,
      (tx) =>
        tx.project.create({
          data: {
            name: dto.name,
            description: dto.description || null,
            // Teammates join by accepting an emailed invitation.
            team: { connect: { id: creatorId } },
            owner: { connect: { id: creatorId } },
          },
          include: { team: { select: userSelect } },
        }),
    );
    return { message: 'Project created successfully', project };
  }

  getAllProjects(userId: number) {
    return this.prisma.project.findMany({
      where: { team: { some: { id: userId } } },
      include: { team: { select: userSelect } },
    });
  }

  async deleteProject(id: number, userId: number) {
    await this.projectAccess.assertProjectOwner(userId, id);
    return this.prisma.project.delete({ where: { id } });
  }

  async updateProject(id: number, dto: UpdateProjectDto, userId: number) {
    await this.projectAccess.assertProjectOwner(userId, id);
    const write = (db: Prisma.TransactionClient) =>
      db.project.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description }
            : {}),
        },
        include: { team: { select: userSelect } },
      });
    return dto.name !== undefined
      ? this.withNameFree(userId, dto.name, id, write)
      : write(this.prisma);
  }

  /** Hands the project to another member, e.g. before the owner leaves it. */
  async transferOwnership(id: number, newOwnerId: number, userId: number) {
    await this.projectAccess.assertProjectOwner(userId, id);
    return this.projectAccess.withMembershipLock(id, async (tx) => {
      // Re-checked under the lock: the caller may have just lost ownership, or the new owner
      // may be leaving at this very moment.
      const project = await tx.project.findUniqueOrThrow({
        where: { id },
        select: { ownerId: true },
      });
      if (project.ownerId !== userId) {
        throw new ForbiddenException('Only the project owner can do this');
      }
      if (newOwnerId === userId) {
        throw new BadRequestException('You already own this project.');
      }
      const isMember = await tx.project.count({
        where: { id, team: { some: { id: newOwnerId } } },
      });
      if (!isMember) {
        throw new BadRequestException(
          'The new owner must be a member of this project.',
        );
      }
      // Invitations the old owner sent stay valid under the new owner (otherwise they would
      // vanish if the old owner later leaves).
      await tx.projectInvitation.updateMany({
        where: { projectId: id, invitedById: userId },
        data: { invitedById: newOwnerId },
      });
      return tx.project.update({
        where: { id },
        data: { ownerId: newOwnerId },
        include: { team: { select: userSelect } },
      });
    });
  }

  /**
   * Finds one of the user's projects from its URL slug, e.g. "website-12" (see common/slug.ts).
   * Older links without the id ("website") still work as long as the name is unambiguous.
   */
  async findBySlug(rawSlug: string, userId: number) {
    const projects = await this.prisma.project.findMany({
      where: { team: { some: { id: userId } } },
      include: { team: { select: userSelect } },
    });
    // Express already decoded the path; this only matters for double-encoded links, and a
    // malformed one ("%") simply matches nothing instead of throwing a 500.
    let slug = rawSlug.toLowerCase();
    try {
      slug = decodeURIComponent(slug);
    } catch {
      /* keep as is */
    }
    const project =
      projects.find((p) => projectSlug(p) === slug) ??
      projects.find((p) => slugify(p.name) === slug);
    if (!project) {
      throw new NotFoundException('Project not found');
    }
    return project;
  }
}
