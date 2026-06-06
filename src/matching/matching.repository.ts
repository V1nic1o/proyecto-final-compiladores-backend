import { Injectable } from '@nestjs/common';
import type { MatchResult } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

export interface MatchResultInsert {
  readonly candidateId: string;
  readonly vacancyId: string;
  readonly compatibilityScore: number;
  readonly skillScore: number;
  readonly experienceScore: number;
  readonly educationScore: number;
}

@Injectable()
export class MatchingRepository {
  constructor(private readonly prisma: PrismaService) {}

  async replaceMatchResultsForVacancy(
    vacancyId: string,
    inputs: readonly MatchResultInsert[],
  ): Promise<MatchResult[]> {
    return this.prisma.$transaction(async (tx) => {
      await tx.matchResult.deleteMany({ where: { vacancyId } });
      if (inputs.length === 0) {
        return [];
      }
      return Promise.all(
        inputs.map((data) =>
          tx.matchResult.create({
            data: {
              candidateId: data.candidateId,
              vacancyId: data.vacancyId,
              compatibilityScore: data.compatibilityScore,
              skillScore: data.skillScore,
              experienceScore: data.experienceScore,
              educationScore: data.educationScore,
            },
          }),
        ),
      );
    });
  }
}
