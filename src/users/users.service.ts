import { ConflictException, Injectable } from '@nestjs/common';
import type { User } from '@prisma/client';
import { UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import type { UserPublic } from './users.repository';
import { UsersRepository } from './users.repository';

@Injectable()
export class UsersService {
  constructor(private readonly usersRepository: UsersRepository) {}

  async createWithHashedPassword(params: {
    email: string;
    plainPassword: string;
    role: UserRole;
    candidateId?: string | null;
  }): Promise<UserPublic> {
    const hash = await bcrypt.hash(params.plainPassword, 12);
    try {
      return await this.usersRepository.create({
        email: params.email,
        passwordHash: hash,
        role: params.role,
        candidateId: params.candidateId,
      });
    } catch {
      throw new ConflictException('Ya existe un usuario con este correo.');
    }
  }

  async validateCredentials(email: string, plainPassword: string): Promise<User | null> {
    const user = await this.usersRepository.findByEmailWithPassword(email);
    if (!user) {
      return null;
    }
    const ok = await bcrypt.compare(plainPassword, user.password);
    return ok ? user : null;
  }

  toPublic(user: User): Omit<User, 'password'> {
    const { password: _p, ...rest } = user;
    void _p;
    return rest;
  }
}
