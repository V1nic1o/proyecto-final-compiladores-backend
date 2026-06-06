import { Injectable } from '@nestjs/common';
import type { Prisma, User } from '@prisma/client';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

const userPublicSelect = {
  id: true,
  email: true,
  role: true,
  candidateId: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

export type UserPublic = Prisma.UserGetPayload<{ select: typeof userPublicSelect }>;

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: {
    email: string;
    passwordHash: string;
    role: UserRole;
    candidateId?: string | null;
  }): Promise<UserPublic> {
    return this.prisma.user.create({
      data: {
        email: data.email.trim().toLowerCase(),
        password: data.passwordHash,
        role: data.role,
        candidateId: data.candidateId ?? null,
      },
      select: userPublicSelect,
    });
  }

  async findByEmailWithPassword(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
  }

  async findById(id: string): Promise<UserPublic | null> {
    return this.prisma.user.findUnique({
      where: { id },
      select: userPublicSelect,
    });
  }
}
