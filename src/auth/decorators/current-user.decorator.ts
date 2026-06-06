import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { JwtAuthUser } from '../types/jwt-user';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): JwtAuthUser => {
    const request = ctx.switchToHttp().getRequest<{ user: JwtAuthUser }>();
    return request.user;
  },
);
