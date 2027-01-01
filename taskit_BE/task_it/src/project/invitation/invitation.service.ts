import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { userSelect } from '../../common/selects';
import { MailService } from '../../mail/mail.service';
import { appUrl, buttonEmail, escapeHtml } from '../../mail/mail-content';
import { RateWindow } from '../../common/rate-window';
import { ProjectAccessService } from '../project-access.service';

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** Invitations one person can send per hour. */
const invitesPerInviter = new RateWindow(20, 60 * 60_000);
/** Invitations one address can receive per hour, from any project. */
const invitesPerAddress = new RateWindow(5, 60 * 60_000);
/** Minimum gap before re-sending an invitation to the same address for the same project. */
const resendCooldown = new RateWindow(1, 10 * 60_000);

/**
 * Text for an email, with anything that looks like a web address broken up so mail clients
 * don't make it clickable ("evil.example/reset" becomes "evil[.]example/reset").
 */
function unlinked(text: string) {
  return text
    .replace(/\b(https?|ftp):\/\//gi, '$1[:]//')
    .replace(/([\p{L}\p{N}-])\.(?=\p{L}{2,})/gu, '$1[.]');
}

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
    return appUrl(`/invite/${token}`);
  }

  async create(
    projectId: number,
    rawEmail: string,
    inviter: { id: number; name?: string | null; email: string },
  ) {
    await this.projectAccess.assertProjectOwner(inviter.id, projectId);
    const email = rawEmail.trim().toLowerCase();

    // Limits per person and per address (not per IP), so invitations can't be used to spam.
    if (invitesPerInviter.isLimited(String(inviter.id))) {
      throw new HttpException(
        "You've sent a lot of invitations in the last hour. Please try again later.",
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    if (
      invitesPerAddress.isLimited(email) ||
      resendCooldown.isLimited(`${projectId}:${email}`)
    ) {
      throw new HttpException(
        'An invitation was sent to this address a few minutes ago. Please wait before sending another.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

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

    invitesPerInviter.hit(String(inviter.id));
    invitesPerAddress.hit(email);
    resendCooldown.hit(`${projectId}:${email}`);

    const url = this.inviteUrl(token);
    // Names are typed by the inviter; keep them from turning into clickable links in the email.
    const who = unlinked(inviter.name || inviter.email);
    const projectName = unlinked(project.name);
    const emailSent = await this.mail.send({
      to: email,
      subject: `${who} invited you to "${projectName}" on TaskIt`,
      text: `${who} invited you to join the project "${projectName}" on TaskIt.\n\nAccept the invitation: ${url}\n\nThis link works for 7 days. Sign in (or sign up) with ${email} to accept.`,
      html: buttonEmail({
        intro: `<strong>${escapeHtml(who)}</strong> invited you to join the project <strong>${escapeHtml(projectName)}</strong> on TaskIt.`,
        button: 'Accept invitation',
        url,
        note: `This link works for 7 days. Sign in or sign up with <strong>${escapeHtml(email)}</strong> to accept.`,
      }),
    });

    return {
      id: invitation.id,
      email,
      expiresAt: invitation.expiresAt,
      emailSent,
      inviteUrl: url,
    };
  }

  /** Owner only: pending invitations show other people's email addresses. */
  async list(projectId: number, userId: number) {
    await this.projectAccess.assertProjectOwner(userId, projectId);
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
    await this.projectAccess.assertProjectOwner(userId, projectId);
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

    return {
      projectId: invitation.project.id,
      projectName: invitation.project.name,
    };
  }

  /** The owner removes anyone else; any member can remove themselves (leave). */
  async removeMember(
    projectId: number,
    memberId: number,
    actingUserId: number,
  ) {
    if (memberId === actingUserId) {
      await this.projectAccess.assertProjectMember(actingUserId, projectId);
    } else {
      await this.projectAccess.assertProjectOwner(actingUserId, projectId);
    }
    return this.projectAccess.withMembershipLock(projectId, async (tx) => {
      // Read under the lock, so ownership can't be handed to this member meanwhile.
      const project = await tx.project.findUniqueOrThrow({
        where: { id: projectId },
        select: { ownerId: true, team: { select: { id: true } } },
      });
      if (!project.team.some((m) => m.id === memberId)) {
        throw new NotFoundException('Member not found');
      }
      // The owner always stays, so a project can never end up with nobody able to open it.
      if (project.ownerId === memberId) {
        throw new BadRequestException(
          "The owner can't leave the project. Make another member the owner first, or delete the project.",
        );
      }
      if (project.ownerId === null && project.team.length === 1) {
        throw new BadRequestException('A project needs at least one member');
      }

      // Unassign them from this project's tasks in one statement.
      await tx.$executeRaw`
        DELETE FROM "public"."_TaskAssignees" ta
        USING "public"."Task" t, "public"."Stage" st, "public"."Section" se
        WHERE ta."A" = t."id" AND t."stageId" = st."id" AND st."sectionId" = se."id"
          AND se."projectId" = ${projectId} AND ta."B" = ${memberId}`;
      // Links they sent stop working, so a removed member can't let themselves back in.
      await tx.projectInvitation.deleteMany({
        where: { projectId, invitedById: memberId },
      });
      // Their assistant conversations here go too: pending proposals must not apply after a
      // re-invite, and the history quotes project data. (Saved history is swept afterwards.)
      await tx.aiThread.deleteMany({ where: { projectId, userId: memberId } });
      await tx.project.update({
        where: { id: projectId },
        data: { team: { disconnect: { id: memberId } } },
      });
      return { success: true };
    });
  }
}
