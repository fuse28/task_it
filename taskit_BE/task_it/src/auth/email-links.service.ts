import { BadRequestException, Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { appUrl, buttonEmail } from '../mail/mail-content';

export type EmailLinkPurpose = 'verify_email' | 'reset_password';

const LINKS: Record<
  EmailLinkPurpose,
  {
    path: string;
    ttlMinutes: number;
    subject: string;
    intro: string;
    button: string;
    note: string;
  }
> = {
  verify_email: {
    path: '/auth/verify-email',
    ttlMinutes: 24 * 60,
    subject: 'Confirm your email for TaskIt',
    intro:
      'Welcome to TaskIt! Confirm your email address to finish creating your account.',
    button: 'Confirm email',
    note: "This link works for 24 hours. If you didn't sign up for TaskIt, you can ignore this email.",
  },
  reset_password: {
    path: '/auth/reset-password',
    ttlMinutes: 60,
    subject: 'Reset your TaskIt password',
    intro: 'We received a request to reset your TaskIt password.',
    button: 'Choose a new password',
    note: "This link works for 1 hour and can be used once. If you didn't ask for this, you can ignore this email; your password stays the same.",
  },
};

const hash = (token: string) =>
  createHash('sha256').update(token).digest('hex');

/**
 * One-time links sent by email: confirming an address and resetting a password.
 * The link carries a random token; only its SHA-256 hash is stored, so a database leak does not
 * give anyone working links. Each link works once and expires.
 */
@Injectable()
export class EmailLinksService {
  constructor(
    private prisma: PrismaService,
    private mail: MailService,
  ) {}

  /** Replaces any unused link of the same kind and emails a fresh one. */
  async send(user: { id: number; email: string }, purpose: EmailLinkPurpose) {
    const link = LINKS[purpose];
    const token = randomBytes(32).toString('base64url');

    await this.prisma.$transaction([
      this.prisma.emailToken.deleteMany({
        where: { userId: user.id, purpose, usedAt: null },
      }),
      this.prisma.emailToken.create({
        data: {
          userId: user.id,
          purpose,
          tokenHash: hash(token),
          expiresAt: new Date(Date.now() + link.ttlMinutes * 60_000),
        },
      }),
    ]);

    const url = appUrl(`${link.path}?token=${token}`);
    await this.mail.send({
      to: user.email,
      subject: link.subject,
      text: `${link.intro}\n\n${link.button}: ${url}\n\n${link.note}`,
      html: buttonEmail({
        intro: link.intro,
        button: link.button,
        url,
        note: link.note,
      }),
    });
  }

  /**
   * Marks the link as used and returns its user id. Fails if the link is unknown, expired or was
   * already used. The update only succeeds once, so two clicks at the same moment cannot both pass.
   */
  async consume(token: string, purpose: EmailLinkPurpose): Promise<number> {
    const record = await this.prisma.emailToken.findUnique({
      where: { tokenHash: hash(token) },
    });
    const used = record
      ? await this.prisma.emailToken.updateMany({
          where: {
            id: record.id,
            purpose,
            usedAt: null,
            expiresAt: { gt: new Date() },
          },
          data: { usedAt: new Date() },
        })
      : { count: 0 };
    if (!record || used.count !== 1) {
      throw new BadRequestException(
        purpose === 'verify_email'
          ? 'This confirmation link is invalid or has expired. Request a new one from the sign-in page.'
          : 'This reset link is invalid or has expired. Request a new one.',
      );
    }
    return record.userId;
  }
}
