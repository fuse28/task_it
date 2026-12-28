import { createParamDecorator, ExecutionContext } from '@nestjs/common';

/** The signed-in user, as loaded by JwtStrategy.validate(). */
export interface AuthUser {
  id: number;
  email: string;
  name: string | null;
  accountType: string;
}

/** `@CurrentUser() user: AuthUser` in a guarded route, instead of `@Request() req` + `req.user`. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser =>
    ctx.switchToHttp().getRequest<{ user: AuthUser }>().user,
);
