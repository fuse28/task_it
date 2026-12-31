import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './jwt.strategy';
import { getJwtSecret } from './jwt-secret';
import { EmailLinksService } from './email-links.service';
import { MailModule } from '../mail/mail.module';

@Module({
  imports: [
    PassportModule,
    MailModule,
    // registerAsync: the secret is read when the app starts (after .env is loaded), not at import time.
    JwtModule.registerAsync({
      useFactory: () => ({
        secret: getJwtSecret(),
        // Each sign() call sets its own expiry (see auth.service.ts).
      }),
    }),
  ],
  providers: [AuthService, EmailLinksService, JwtStrategy, PrismaService],
  controllers: [AuthController],
  exports: [AuthService],
})
export class AuthModule {}
