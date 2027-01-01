import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Email, NewPassword } from '../common/validation';
import { AuthService } from './auth.service';
import { CreateUserDto } from '../users/user.dto';

export class LoginDto {
  @Email()
  email: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(200)
  password: string;
}

export class GoogleLoginDto {
  @IsNotEmpty()
  @IsString()
  @MaxLength(4096)
  idToken: string;
}

export class RefreshTokenDto {
  @IsNotEmpty({ message: 'Refresh token missing' })
  @IsString()
  @MaxLength(2048)
  refreshToken: string;
}

export class VerifyEmailDto {
  @IsNotEmpty()
  @IsString()
  @MaxLength(200)
  token: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(200)
  password: string;
}

export class EmailDto {
  @Email()
  email: string;
}

export class TokenDto {
  @IsNotEmpty()
  @IsString()
  @MaxLength(200)
  token: string;
}

export class ResetPasswordDto extends TokenDto {
  @NewPassword()
  password: string;
}

/**
 * Per-IP limits on the sign-in endpoints (the app-wide limit is in app.module.ts). They stop
 * password guessing and email flooding; a normal person never comes close to them.
 */
const MINUTE = 60_000;
const SIGN_IN_LIMIT = { default: { limit: 10, ttl: MINUTE } };
const EMAIL_LIMIT = { default: { limit: 5, ttl: 15 * MINUTE } };

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('register')
  @Throttle(EMAIL_LIMIT)
  register(@Body() dto: CreateUserDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @Throttle(SIGN_IN_LIMIT)
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto.email, dto.password);
  }

  @Post('googleSignin')
  @Throttle(SIGN_IN_LIMIT)
  @HttpCode(HttpStatus.OK)
  googleLogin(@Body() dto: GoogleLoginDto) {
    return this.authService.googleLogin(dto.idToken);
  }

  @Post('refresh')
  @Throttle({ default: { limit: 30, ttl: MINUTE } })
  @HttpCode(HttpStatus.OK)
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@Body() dto: RefreshTokenDto) {
    return this.authService.logout(dto.refreshToken);
  }

  @Post('resend-verification')
  @Throttle(EMAIL_LIMIT)
  @HttpCode(HttpStatus.OK)
  resendVerification(@Body() dto: EmailDto) {
    return this.authService.resendVerification(dto.email);
  }

  @Post('verify-email')
  @Throttle(SIGN_IN_LIMIT)
  @HttpCode(HttpStatus.OK)
  verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.authService.verifyEmail(dto.token, dto.password);
  }

  @Post('forgot-password')
  @Throttle(EMAIL_LIMIT)
  @HttpCode(HttpStatus.OK)
  forgotPassword(@Body() dto: EmailDto) {
    return this.authService.forgotPassword(dto.email);
  }

  @Post('reset-password')
  @Throttle(SIGN_IN_LIMIT)
  @HttpCode(HttpStatus.OK)
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto.token, dto.password);
  }
}
