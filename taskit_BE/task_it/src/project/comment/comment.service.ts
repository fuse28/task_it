import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { userSelect } from '../../common/selects';
import { ProjectAccessService } from '../project-access.service';
import { KnowledgeService } from '../../knowledge/knowledge.service';

@Injectable()
export class CommentService {
  constructor(
    private prisma: PrismaService,
    private projectAccess: ProjectAccessService,
    private knowledge: KnowledgeService,
  ) {}

  async create(
    taskId: number,
    authorId: number,
    content: string,
    mentionedUserIds: number[] = [],
  ) {
    const projectId = await this.projectAccess.assertTaskMember(
      authorId,
      taskId,
    );
    await this.projectAccess.assertAllMembers(projectId, mentionedUserIds);
    content = await this.normalizeMentions(content, mentionedUserIds);
    const created = await this.prisma.comment.create({
      data: {
        taskId,
        authorId,
        content,
        mentions: { connect: mentionedUserIds.map((id) => ({ id })) },
      },
      include: {
        author: { select: userSelect },
        mentions: { select: userSelect },
      },
    });
    this.knowledge.scheduleReindexTask(taskId); // comments are searchable by the AI assistant
    return created;
  }

  /**
   * Mention tokens ("@[Label](id)") render as chips. A token for someone who isn't in
   * `mentionedUserIds` (already checked to be project members) becomes plain "@Label" text, and
   * a real one gets the person's actual name, so nobody can forge a chip like "@[Admin](999)".
   */
  private async normalizeMentions(content: string, mentionedUserIds: number[]) {
    const people = mentionedUserIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: mentionedUserIds } },
          select: { id: true, name: true, email: true },
        })
      : [];
    const nameOf = new Map(people.map((p) => [p.id, p.name || p.email]));
    return content.replace(
      /@\[([^\]]+)\]\((\d+)\)/g,
      (_token, label: string, id: string) => {
        const name = nameOf.get(Number(id));
        return name ? `@[${name.replace(/[[\]()]/g, '')}](${id})` : `@${label}`;
      },
    );
  }

  /** The comment, if `userId` wrote it and is still on the project. */
  private async findOwn(id: number, userId: number, verb: 'edit' | 'delete') {
    const comment = await this.prisma.comment.findUnique({ where: { id } });
    if (!comment) throw new NotFoundException('Comment not found');
    const projectId = await this.projectAccess.assertTaskMember(
      userId,
      comment.taskId,
    );
    if (comment.authorId !== userId) {
      throw new ForbiddenException(`You can only ${verb} your own comments`);
    }
    return { comment, projectId };
  }

  async update(
    id: number,
    userId: number,
    content: string,
    mentionedUserIds: number[] = [],
  ) {
    const { comment, projectId } = await this.findOwn(id, userId, 'edit');
    await this.projectAccess.assertAllMembers(projectId, mentionedUserIds);
    content = await this.normalizeMentions(content, mentionedUserIds);

    const updated = await this.prisma.comment.update({
      where: { id },
      data: {
        content,
        mentions: {
          set: mentionedUserIds.map((mentionId) => ({ id: mentionId })),
        },
      },
      include: {
        author: { select: userSelect },
        mentions: { select: userSelect },
      },
    });
    this.knowledge.scheduleReindexTask(comment.taskId);
    return updated;
  }

  async delete(id: number, userId: number) {
    const { comment, projectId } = await this.findOwn(id, userId, 'delete');

    const deleted = await this.prisma.comment.delete({ where: { id } });
    await this.knowledge
      .removeComment(id, projectId)
      .catch(() => this.knowledge.scheduleReindexTask(comment.taskId));
    return deleted;
  }
}
