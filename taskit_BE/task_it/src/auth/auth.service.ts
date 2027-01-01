import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash } from 'crypto';
import { RateWindow } from '../common/rate-window';
import * as bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from '../users/user.dto';
import { EmailLinksService } from './email-links.service';

/**
 * Short-lived access token; the frontend renews it with the refresh token when it expires.
 * Short matters: an access token cannot be revoked, so after logout it keeps working until expiry.
 */
const ACCESS_TOKEN_TTL = '15m';
const REFRESH_TOKEN_TTL = '30d';

/**
 * Refresh tokens are long random JWTs, so a fast SHA-256 is enough to store them safely and lets
 * us look a session up directly. (bcrypt is wrong here: it only reads the first 72 bytes, and all
 * JWTs of one user share those, so any of the user's tokens matched any of their sessions.)
 */
const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

const normalizeEmail = (email: string) => email.trim().toLowerCase();

/**
 * Compared against when the email has no password, so a wrong email takes as long as a wrong
 * password and response times don't reveal which emails are registered.
 */
const DUMMY_HASH = bcrypt.hashSync('timing-equaliser', 12);

const makePublicId = (prefix: string) => `${prefix}-${uuidv4().slice(0, 8)}`;

/** Failed sign-ins allowed per account in 15 minutes before it is paused. */
const failedLogins = new RateWindow(10, 15 * 60_000);
/** How long after a refresh the previous refresh token is just rejected, not treated as stolen. */
const REUSE_GRACE_MS = 30_000;

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private emailLinks: EmailLinksService,
  ) {}

  /**
   * Creates the account and emails a confirmation link. The user can sign in once they have
   * confirmed their address, so nobody can create accounts with emails they don't own.
   */
  async register(dto: CreateUserDto) {
    const email = normalizeEmail(dto.email);
    const existing = await this.findByEmail(email);
    if (existing?.emailVerifiedAt) {
      throw new ConflictException('User with this email already exists');
    }

    const signup = {
      passwordHash: await bcrypt.hash(dto.password, 12),
      name: dto.name,
      accountType: dto.accountType,
    };
    const select = { id: true, email: true, name: true, accountType: true };
    // An unconfirmed account proves nothing about who owns the address: someone may have
    // registered another person's email first. So signing up again never changes the account.
    // Each signup gets its own confirmation link that carries its own password; confirming a
    // link requires that password and only then applies it. The inbox owner confirms their own
    // signup; a link from someone else's signup is useless without that person's password.
    const user =
      existing ??
      (await this.prisma.user.create({
        data: {
          publicId: makePublicId('LOC'),
          email,
          password: signup.passwordHash,
          name: signup.name,
          accountType: signup.accountType,
          provider: 'local',
          providerId: `local-${uuidv4()}`,
        },
        select,
      }));
    await this.emailLinks.send(user, 'verify_email', signup);
    return {
      user: {
        id: user.id,
        email: user.email,
        name: signup.name,
        accountType: signup.accountType,
      },
      verificationRequired: true,
    };
  }

  async googleLogin(idToken: string) {
    const { OAuth2Client } = await import('google-auth-library');
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      throw new UnauthorizedException('Google client not configured');
    }
    // A malformed or forged token makes the library throw; that's a failed sign-in, not a 500.
    const ticket = await new OAuth2Client(clientId)
      .verifyIdToken({ idToken, audience: clientId })
      .catch(() => {
        throw new UnauthorizedException('Invalid Google token');
      });
    const payload = ticket.getPayload();
    if (!payload?.email) {
      throw new UnauthorizedException('Invalid Google token');
    }
    // An unverified Google email must not be linked to an existing account with that address.
    if (!payload.email_verified) {
      throw new UnauthorizedException(
        'Your Google email address is not verified',
      );
    }
    const email = normalizeEmail(payload.email);
    const googleId = payload.sub;

    let user =
      (await this.prisma.user.findFirst({
        where: { provider: 'google', providerId: googleId },
      })) ?? (await this.findByEmail(email));
    if (!user) {
      user = await this.prisma.user.create({
        data: {
          publicId: makePublicId('GGL'),
          email,
          name: payload.name || payload.given_name || '',
          accountType: 'personal',
          provider: 'google',
          providerId: googleId,
          password: '',
          emailVerifiedAt: new Date(), // Google checked the address (email_verified above)
        },
      });
    } else if (user.provider !== 'google' || user.providerId !== googleId) {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: {
          provider: 'google',
          providerId: googleId,
          emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
          // An unconfirmed account's password may have been set by someone who registered
          // this address first; Google just proved who owns it, so drop that password.
          ...(user.emailVerifiedAt ? {} : { password: null }),
        },
      });
      // Pending signups for this address (possibly someone else's) can no longer confirm it.
      await this.prisma.emailToken.deleteMany({
        where: { userId: user.id, purpose: 'verify_email', usedAt: null },
      });
    }

    return {
      user: this.publicUser(user),
      ...(await this.startSession(user.id, user.email)),
    };
  }

  async login(rawEmail: string, password: string) {
    const email = normalizeEmail(rawEmail);
    // Per account, not per IP (an attacker can rotate IPs). Applied the same way whether or
    // not the account exists, so the limit doesn't reveal which emails are registered.
    if (failedLogins.isLimited(email)) {
      throw new HttpException(
        'Too many failed sign-in attempts for this account. Try again in 15 minutes, or reset your password.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const user = await this.findByEmail(email);
    // Google-only accounts have no password, so they fail here like a wrong password.
    const matches = await bcrypt.compare(
      password,
      user?.password || DUMMY_HASH,
    );
    if (!user?.password || !matches) {
      failedLogins.hit(email);
      throw new UnauthorizedException('Invalid credentials');
    }
    failedLogins.clear(email);
    // Checked only after the password, so this never tells a stranger whether an email is registered.
    if (!user.emailVerifiedAt) {
      throw new ForbiddenException({
        message:
          'Please confirm your email first. We sent a link to your inbox when you signed up.',
        code: 'EMAIL_NOT_VERIFIED',
      });
    }
    return {
      user: this.publicUser(user),
      ...(await this.startSession(user.id, user.email)),
    };
  }

  /** Swaps a valid refresh token for a new pair. The old refresh token stops working. */
  /**
   * Swaps a valid refresh token for a new pair; the old one stops working. Only one of several
   * simultaneous refreshes with the same token succeeds (the swap is a compare-and-set).
   * An old token presented again well after it was swapped means someone copied it, so the
   * whole session is revoked and both the thief and the owner must sign in again.
   */
  async refresh(refreshToken: string) {
    const payload = this.verifyRefresh(refreshToken);
    if (!payload) throw new UnauthorizedException('Invalid Refresh Token');
    const oldHash = hashToken(refreshToken);
    const tokens = this.signTokens(payload.userId, payload.email);
    const swapped = await this.prisma.session.updateMany({
      where: { userId: payload.userId, refreshHash: oldHash, revokedAt: null },
      data: {
        refreshHash: hashToken(tokens.refreshToken),
        previousRefreshHash: oldHash,
        rotatedAt: new Date(),
      },
    });
    if (swapped.count === 1) return tokens;

    // A few seconds' grace covers two tabs refreshing at the same moment.
    await this.prisma.session.updateMany({
      where: {
        userId: payload.userId,
        previousRefreshHash: oldHash,
        revokedAt: null,
        rotatedAt: { lt: new Date(Date.now() - REUSE_GRACE_MS) },
      },
      data: { revokedAt: new Date() },
    });
    throw new UnauthorizedException('Invalid Refresh Token');
  }

  /** Always succeeds, so a stale or unknown token never blocks signing out. */
  async logout(refreshToken: string) {
    const session = await this.findSession(refreshToken);
    if (session) {
      await this.prisma.session.update({
        where: { id: session.id },
        data: { revokedAt: new Date() },
      });
    }
    return { success: true };
  }

  /**
   * Sends a new confirmation link. Always answers the same way, so it can't be used to find out
   * which emails have accounts.
   */
  async resendVerification(rawEmail: string) {
    const user = await this.findByEmail(normalizeEmail(rawEmail));
    if (user && !user.emailVerifiedAt) {
      await this.emailLinks.send(user, 'verify_email');
    }
    return { success: true };
  }

  /**
   * Confirms the address with the password chosen in the signup that sent this link, applies
   * that signup's password and details, and signs the user in. Wrong password: the link stays
   * usable. A link for an already-confirmed account is rejected like any used link, since
   * signing up again can't create links for confirmed accounts and the rest are deleted.
   */
  async verifyEmail(token: string, password: string) {
    const invalid = () =>
      new BadRequestException(
        'This confirmation link is invalid or has expired. Request a new one from the sign-in page.',
      );
    const pending = await this.emailLinks.peek(token, 'verify_email');
    if (!pending) throw invalid();
    const user = await this.prisma.user.findUnique({
      where: { id: pending.userId },
    });
    if (!user || user.emailVerifiedAt) throw invalid();

    // Links from a resend carry no signup details: they use the account's current password.
    const expected = pending.passwordHash ?? user.password;
    if (!expected || !(await bcrypt.compare(password, expected))) {
      throw new BadRequestException({
        message:
          "That isn't the password chosen when this link was requested. Enter the password you signed up with, or sign up again to get a new link.",
        code: 'CONFIRM_PASSWORD_MISMATCH',
      });
    }

    const link = await this.emailLinks.consumeRecord(token, 'verify_email');
    const [applied] = await this.prisma.$transaction([
      // Only an account that is still unconfirmed takes the signup's details.
      this.prisma.user.updateMany({
        where: { id: link.userId, emailVerifiedAt: null },
        data: {
          emailVerifiedAt: new Date(),
          ...(link.passwordHash
            ? { password: link.passwordHash, provider: 'local' }
            : {}),
          ...(link.name ? { name: link.name } : {}),
          ...(link.accountType ? { accountType: link.accountType } : {}),
        },
      }),
      // The other pending signups for this address are now void.
      this.prisma.emailToken.deleteMany({
        where: { userId: link.userId, purpose: 'verify_email', usedAt: null },
      }),
    ]);
    // Another signup's link was confirmed first (at the same moment): this one lost.
    if (applied.count !== 1) throw invalid();
    // Inbox and password are both proven, so sign them in straight away.
    const confirmed = await this.prisma.user.findUniqueOrThrow({
      where: { id: link.userId },
    });
    return {
      user: this.publicUser(confirmed),
      ...(await this.startSession(confirmed.id, confirmed.email)),
    };
  }

  /** Emails a reset link if the account exists. Same answer either way (see resendVerification). */
  async forgotPassword(rawEmail: string) {
    const user = await this.findByEmail(normalizeEmail(rawEmail));
    if (user) {
      await this.emailLinks.send(user, 'reset_password');
    }
    return { success: true };
  }

  /**
   * Sets the new password and signs the account out everywhere, in case someone else had access.
   * Opening the emailed link also proves the address, so it counts as verified.
   */
  async resetPassword(token: string, password: string) {
    const userId = await this.emailLinks.consume(token, 'reset_password');
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: {
          password: await bcrypt.hash(password, 12),
          emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
        },
      }),
      this.prisma.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
    return { success: true };
  }

  /**
   * Emails are stored lower-case. Older accounts may have been saved with capitals, so the lookup
   * ignores case.
   */
  private findByEmail(email: string) {
    return this.prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
    });
  }

  private publicUser(user: {
    id: number;
    email: string;
    name: string | null;
    accountType: string;
  }) {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      accountType: user.accountType,
    };
  }

  private signTokens(userId: number, email: string) {
    const sub = String(userId);
    return {
      accessToken: this.jwtService.sign(
        { sub, email },
        { expiresIn: ACCESS_TOKEN_TTL },
      ),
      refreshToken: this.jwtService.sign(
        // jti makes every refresh token unique, even two issued in the same second.
        { sub, email, type: 'refresh', jti: uuidv4() },
        { expiresIn: REFRESH_TOKEN_TTL },
      ),
    };
  }

  private async startSession(userId: number, email: string) {
    const tokens = this.signTokens(userId, email);
    await this.prisma.session.create({
      data: { userId, refreshHash: hashToken(tokens.refreshToken) },
    });
    return tokens;
  }

  /** The live session a refresh token belongs to, or null if the token is invalid, expired or revoked. */
  private async findSession(refreshToken: string) {
    const payload = this.verifyRefresh(refreshToken);
    if (!payload) return null;
    const session = await this.prisma.session.findFirst({
      where: {
        userId: payload.userId,
        refreshHash: hashToken(refreshToken),
        revokedAt: null,
      },
      select: { id: true, userId: true },
    });
    return session ? { ...session, email: payload.email } : null;
  }

  /** The user a refresh token was signed for, or null if it is invalid or expired. */
  private verifyRefresh(refreshToken: string) {
    let payload: { sub?: string; email?: string; type?: string };
    try {
      payload = this.jwtService.verify(refreshToken);
    } catch {
      return null;
    }
    if (payload.type !== 'refresh' || !payload.sub || !payload.email)
      return null;
    return { userId: Number(payload.sub), email: payload.email };
  }
}
