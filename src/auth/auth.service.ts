import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { User } from '@prisma/client';
import { UserRole } from '@prisma/client';
import { UsersService } from '../users/users.service';
import type { JwtPayload } from './types/jwt-user';

export interface SafeUserPayload {
  readonly id: string;
  readonly email: string;
  readonly role: UserRole;
  readonly candidateId: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async register(params: {
    email: string;
    password: string;
    role?: UserRole;
  }): Promise<{ access_token: string; user: SafeUserPayload }> {
    const role = params.role ?? UserRole.RECRUITER;
    if (role === UserRole.ADMIN) {
      throw new ForbiddenException('No puedes registrarte con rol ADMIN.');
    }

    const user = await this.usersService.createWithHashedPassword({
      email: params.email,
      plainPassword: params.password,
      role,
    });

    return this.issueTokens(user);
  }

  async login(params: {
    email: string;
    password: string;
  }): Promise<{ access_token: string; user: SafeUserPayload }> {
    const user = await this.usersService.validateCredentials(params.email, params.password);
    if (!user) {
      throw new UnauthorizedException('Credenciales incorrectas.');
    }
    return this.issueTokens(user);
  }

  private issueTokens(user: User | SafeUserPayload): {
    access_token: string;
    user: SafeUserPayload;
  } {
    const safe = this.toSafeUser(user);
    const payload: JwtPayload = {
      sub: safe.id,
      email: safe.email,
      role: safe.role,
    };
    const access_token = this.jwtService.sign(payload);
    return { access_token, user: safe };
  }

  private toSafeUser(user: User | SafeUserPayload): SafeUserPayload {
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      candidateId: user.candidateId ?? null,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
