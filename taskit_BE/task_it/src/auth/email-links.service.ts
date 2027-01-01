import { BadRequestException, Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { RateWindow } from '../common/rate-window';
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

/** Confirmation emails one account can receive per hour (signups + resends). */
const MAX_CONFIRMATIONS_PER_HOUR = 5;

/** Account emails (confirm + reset) one address can receive per hour. */
export const emailsPerAddress = new RateWindow(6, 60 * 60_000);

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

  /**
   * Emails a fresh link. A reset link replaces any unused reset link.
   *
   * Signup confirmations are the exception (`signup` given): each signup's link carries that
   * signup's own password hash and details, and other pending signups' links stay valid, so
   * someone re-registering an address can't cancel the real owner's link. To stop that being
   * used to flood an inbox, an account gets at most MAX_CONFIRMATIONS_PER_HOUR confirmation
   * emails an hour. Returns false when nothing was sent because of that limit.
   */
  async send(
    user: { id: number; email: string },
    purpose: EmailLinkPurpose,
    signup?: { passwordHash: string; name: string; accountType: string },
  ): Promise<boolean> {
    const link = LINKS[purpose];
    const token = randomBytes(32).toString('base64url');
    // Whatever the route (signup, resend, forgot password) and whoever asks, one address gets
    // a bounded number of emails, so the app can't be used to flood someone's inbox.
    if (!emailsPerAddress.tryHit(user.email.toLowerCase())) return false;
    const unused = { userId: user.id, purpose, usedAt: null };

    if (purpose === 'verify_email') {
      const sentLastHour = await this.prisma.emailToken.count({
        where: {
          userId: user.id,
          purpose,
          createdAt: { gt: new Date(Date.now() - 60 * 60_000) },
        },
      });
      if (sentLastHour >= MAX_CONFIRMATIONS_PER_HOUR) return false;
    }

    await this.prisma.$transaction([
      // A new reset link replaces older ones. Confirmation links never cancel each other:
      // otherwise anyone could cancel the owner's link by signing up or pressing "resend".
      ...(purpose === 'reset_password'
        ? [this.prisma.emailToken.deleteMany({ where: unused })]
        : []),
      this.prisma.emailToken.create({
        data: {
          userId: user.id,
          purpose,
          tokenHash: hash(token),
          expiresAt: new Date(Date.now() + link.ttlMinutes * 60_000),
          ...signup,
        },
      }),
    ]);

    const url = appUrl(`${link.path}?token=${token}`);
    // Not awaited: with real SMTP, waiting would make requests for existing addresses
    // measurably slower than for unknown ones. MailService logs its own failures.
    void this.mail.send({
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
    return true;
  }

  /**
   * Marks the link as used and returns its user id. Fails if the link is unknown, expired or was
   * already used. The update only succeeds once, so two clicks at the same moment cannot both pass.
   */
  async consume(token: string, purpose: EmailLinkPurpose) {
    return (await this.consumeRecord(token, purpose)).userId;
  }

  /** Like consume, but returns the whole link record (including signup details). */
  async consumeRecord(token: string, purpose: EmailLinkPurpose) {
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
    return record;
  }

  /** Looks up a still-usable link without using it up (e.g. to check a password first). */
  async peek(token: string, purpose: EmailLinkPurpose) {
    return this.prisma.emailToken.findFirst({
      where: {
        tokenHash: hash(token),
        purpose,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
    });
  }
}
