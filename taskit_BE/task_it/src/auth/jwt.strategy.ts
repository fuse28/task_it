import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../prisma/prisma.service';
import { getJwtSecret } from './jwt-secret';
import type { AuthUser } from '../common/current-user.decorator';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: getJwtSecret(),
    });
  }

  /** Runs after the signature and expiry are checked. Its return value becomes `request.user`. */
  async validate(payload: { sub?: string; type?: string }): Promise<AuthUser> {
    const userId = Number(payload.sub);
    // A refresh token must never be accepted as an access token.
    if (!Number.isInteger(userId) || payload.type === 'refresh') {
      throw new UnauthorizedException('Invalid or expired token');
    }
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true, accountType: true },
    });
    if (!user) throw new UnauthorizedException('Invalid or expired token');
    return user;
  }
}
