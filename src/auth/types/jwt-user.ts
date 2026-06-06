import type { UserRole } from '@prisma/client';

export interface JwtPayload {
  readonly sub: string;
  readonly email: string;
  readonly role: UserRole;
}

export interface JwtAuthUser {
  readonly userId: string;
  readonly email: string;
  readonly role: UserRole;
}
