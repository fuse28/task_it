import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash } from 'crypto';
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

    const details = {
      password: await bcrypt.hash(dto.password, 12),
      name: dto.name.trim(),
      accountType: dto.accountType,
    };
    const select = { id: true, email: true, name: true, accountType: true };
    // An unconfirmed account proves nothing about who owns the address: someone may have
    // registered another person's email first. Signing up again replaces its password and
    // details, and only whoever opens the new link (the inbox owner) can confirm it.
    const user = existing
      ? await this.prisma.user.update({
          where: { id: existing.id },
          data: { ...details, provider: 'local' },
          select,
        })
      : await this.prisma.user.create({
          data: {
            ...details,
            publicId: makePublicId('LOC'),
            email,
            provider: 'local',
            providerId: `local-${uuidv4()}`,
          },
          select,
        });
    await this.emailLinks.send(user, 'verify_email');
    return { user, verificationRequired: true };
  }

  async googleLogin(idToken: string) {
    const { OAuth2Client } = await import('google-auth-library');
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      throw new UnauthorizedException('Google client not configured');
    }
    const ticket = await new OAuth2Client(clientId).verifyIdToken({
      idToken,
      audience: clientId,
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
    }

    return {
      user: this.publicUser(user),
      ...(await this.startSession(user.id, user.email)),
    };
  }

  async login(rawEmail: string, password: string) {
    const user = await this.findByEmail(normalizeEmail(rawEmail));
    // Google-only accounts have no password, so they fail here like a wrong password.
    const matches = await bcrypt.compare(
      password,
      user?.password || DUMMY_HASH,
    );
    if (!user?.password || !matches) {
      throw new UnauthorizedException('Invalid credentials');
    }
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
  async refresh(refreshToken: string) {
    const session = await this.findSession(refreshToken);
    if (!session) {
      throw new UnauthorizedException('Invalid Refresh Token');
    }
    const tokens = this.signTokens(session.userId, session.email);
    await this.prisma.session.update({
      where: { id: session.id },
      data: { refreshHash: hashToken(tokens.refreshToken) },
    });
    return tokens;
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

  async verifyEmail(token: string) {
    const userId = await this.emailLinks.consume(token, 'verify_email');
    await this.prisma.user.update({
      where: { id: userId },
      data: { emailVerifiedAt: new Date() },
    });
    return { success: true };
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
    let payload: { sub?: string; email?: string; type?: string };
    try {
      payload = this.jwtService.verify(refreshToken);
    } catch {
      return null;
    }
    if (payload.type !== 'refresh' || !payload.sub || !payload.email)
      return null;

    const session = await this.prisma.session.findFirst({
      where: {
        userId: Number(payload.sub),
        refreshHash: hashToken(refreshToken),
        revokedAt: null,
      },
      select: { id: true, userId: true },
    });
    return session ? { ...session, email: payload.email } : null;
  }
}
