import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash } from 'crypto';
import * as bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from '../users/user.dto';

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

const makePublicId = (prefix: string) => `${prefix}-${uuidv4().slice(0, 8)}`;

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  /** Creates the account only. The user signs in afterwards (the signup screen asks them to). */
  async register(dto: CreateUserDto) {
    const email = normalizeEmail(dto.email);
    if (await this.findByEmail(email)) {
      throw new ConflictException('User with this email already exists');
    }

    const user = await this.prisma.user.create({
      data: {
        publicId: makePublicId('LOC'),
        email,
        password: await bcrypt.hash(dto.password, 12),
        name: dto.name.trim(),
        accountType: dto.accountType,
        provider: 'local',
        providerId: `local-${uuidv4()}`,
      },
      select: { id: true, email: true, name: true, accountType: true },
    });
    return { user };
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
        },
      });
    } else if (user.provider !== 'google' || user.providerId !== googleId) {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: { provider: 'google', providerId: googleId },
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
    if (!user?.password || !(await bcrypt.compare(password, user.password))) {
      throw new UnauthorizedException('Invalid credentials');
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
