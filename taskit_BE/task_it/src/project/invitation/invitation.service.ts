import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { userSelect } from '../../common/selects';
import { MailService } from '../../mail/mail.service';
import { ProjectAccessService } from '../project-access.service';

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

@Injectable()
export class InvitationService {
  constructor(
    private prisma: PrismaService,
    private projectAccess: ProjectAccessService,
    private mail: MailService,
  ) {}

  private inviteUrl(token: string) {
    const base = process.env.APP_URL || 'http://localhost:3000';
    return `${base.replace(/\/$/, '')}/invite/${token}`;
  }

  async create(
    projectId: number,
    rawEmail: string,
    inviter: { id: number; name?: string | null; email: string },
  ) {
    await this.projectAccess.assertProjectMember(inviter.id, projectId);
    const email = rawEmail.trim().toLowerCase();

    const alreadyMember = await this.prisma.project.findFirst({
      where: {
        id: projectId,
        team: { some: { email: { equals: email, mode: 'insensitive' } } },
      },
      select: { id: true },
    });
    if (alreadyMember) {
      throw new BadRequestException('That person is already on this project');
    }

    const project = await this.prisma.project.findUniqueOrThrow({
      where: { id: projectId },
      select: { name: true },
    });

    // Re-inviting the same email issues a fresh link and invalidates the old one.
    const token = randomBytes(32).toString('hex');
    const data = {
      tokenHash: hashToken(token),
      invitedById: inviter.id,
      expiresAt: new Date(Date.now() + INVITE_TTL_MS),
    };
    const invitation = await this.prisma.projectInvitation.upsert({
      where: { projectId_email: { projectId, email } },
      create: { projectId, email, ...data },
      update: data,
    });

    const url = this.inviteUrl(token);
    const who = inviter.name || inviter.email;
    const emailSent = await this.mail.send({
      to: email,
      subject: `${who} invited you to "${project.name}" on TaskIt`,
      text: `${who} invited you to join the project "${project.name}" on TaskIt.\n\nAccept the invitation: ${url}\n\nThis link works for 7 days. Sign in (or sign up) with ${email} to accept.`,
      html: `<p><strong>${escapeHtml(who)}</strong> invited you to join the project <strong>${escapeHtml(project.name)}</strong> on TaskIt.</p>
<p><a href="${url}" style="display:inline-block;padding:10px 18px;background:#111;color:#fff;border-radius:6px;text-decoration:none">Accept invitation</a></p>
<p style="color:#666;font-size:13px">This link works for 7 days. Sign in or sign up with <strong>${escapeHtml(email)}</strong> to accept.<br/>If the button does not work, open: ${url}</p>`,
    });

    return {
      id: invitation.id,
      email,
      expiresAt: invitation.expiresAt,
      emailSent,
      inviteUrl: url,
    };
  }

  async list(projectId: number, userId: number) {
    await this.projectAccess.assertProjectMember(userId, projectId);
    return this.prisma.projectInvitation.findMany({
      where: { projectId, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        createdAt: true,
        expiresAt: true,
        invitedBy: { select: userSelect },
      },
    });
  }

  async revoke(projectId: number, invitationId: number, userId: number) {
    await this.projectAccess.assertProjectMember(userId, projectId);
    const result = await this.prisma.projectInvitation.deleteMany({
      where: { id: invitationId, projectId },
    });
    if (result.count === 0) throw new NotFoundException('Invitation not found');
    return { success: true };
  }

  private async findValid(token: string) {
    const invitation = await this.prisma.projectInvitation.findUnique({
      where: { tokenHash: hashToken(token) },
      include: {
        project: { select: { id: true, name: true } },
        invitedBy: { select: userSelect },
      },
    });
    if (!invitation || invitation.expiresAt < new Date()) {
      throw new NotFoundException('This invitation is invalid or has expired');
    }
    return invitation;
  }

  /** Public: lets the invite page show what is being accepted before sign-in. */
  async preview(token: string) {
    const invitation = await this.findValid(token);
    return {
      projectName: invitation.project.name,
      invitedBy: invitation.invitedBy.name || invitation.invitedBy.email,
      email: invitation.email,
    };
  }

  async accept(token: string, user: { id: number; email: string }) {
    const invitation = await this.findValid(token);
    if (invitation.email !== user.email.trim().toLowerCase()) {
      throw new ForbiddenException(
        `This invitation was sent to ${invitation.email}. Sign in with that email to accept it.`,
      );
    }

    await this.prisma.$transaction([
      this.prisma.project.update({
        where: { id: invitation.projectId },
        data: { team: { connect: { id: user.id } } },
      }),
      this.prisma.projectInvitation.delete({ where: { id: invitation.id } }),
    ]);

    return { projectId: invitation.project.id, projectName: invitation.project.name };
  }

  async removeMember(
    projectId: number,
    memberId: number,
    actingUserId: number,
  ) {
    await this.projectAccess.assertProjectMember(actingUserId, projectId);
    const project = await this.prisma.project.findUniqueOrThrow({
      where: { id: projectId },
      select: { team: { select: { id: true } } },
    });
    if (!project.team.some((m) => m.id === memberId)) {
      throw new NotFoundException('Member not found');
    }
    if (project.team.length === 1) {
      throw new BadRequestException('A project needs at least one member');
    }

    const assigned = await this.prisma.task.findMany({
      where: {
        assignees: { some: { id: memberId } },
        stage: { section: { projectId } },
      },
      select: { id: true },
    });

    await this.prisma.$transaction([
      ...assigned.map((t) =>
        this.prisma.task.update({
          where: { id: t.id },
          data: { assignees: { disconnect: { id: memberId } } },
        }),
      ),
      this.prisma.project.update({
        where: { id: projectId },
        data: { team: { disconnect: { id: memberId } } },
      }),
    ]);
    return { success: true };
  }
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
