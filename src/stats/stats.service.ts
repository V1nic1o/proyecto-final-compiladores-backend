import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

export type DashboardTopCandidate = {
  candidateId: string;
  name: string;
  email: string;
  vacancyTitle: string;
  compatibilityScore: number;
};

export type DashboardSkillCount = { name: string; count: number };

export type DashboardResponse = {
  totalCandidates: number;
  totalVacancies: number;
  totalMatchRows: number;
  averageCompatibility: number | null;
  topCandidates: DashboardTopCandidate[];
  topSkills: DashboardSkillCount[];
};

@Injectable()
export class StatsService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboard(): Promise<DashboardResponse> {
    const [totalCandidates, totalVacancies, agg, topSkillsRaw, topMatchRows] = await Promise.all([
      this.prisma.candidate.count(),
      this.prisma.vacancy.count(),
      this.prisma.matchResult.aggregate({ _avg: { compatibilityScore: true }, _count: { _all: true } }),
      this.prisma.skill.groupBy({
        by: ['name'],
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 12,
      }),
      this.prisma.matchResult.findMany({
        orderBy: { compatibilityScore: 'desc' },
        take: 24,
        include: {
          candidate: { select: { id: true, name: true, email: true } },
          vacancy: { select: { title: true } },
        },
      }),
    ]);

    const seen = new Set<string>();
    const topCandidates: DashboardTopCandidate[] = [];
    for (const row of topMatchRows) {
      if (seen.has(row.candidateId)) {
        continue;
      }
      seen.add(row.candidateId);
      topCandidates.push({
        candidateId: row.candidateId,
        name: row.candidate.name,
        email: row.candidate.email,
        vacancyTitle: row.vacancy.title,
        compatibilityScore: row.compatibilityScore,
      });
      if (topCandidates.length >= 8) {
        break;
      }
    }

    const avg = agg._avg.compatibilityScore;
    return {
      totalCandidates,
      totalVacancies,
      totalMatchRows: agg._count._all,
      averageCompatibility: avg === null || avg === undefined ? null : Math.round(avg * 10) / 10,
      topCandidates,
      topSkills: topSkillsRaw.map((r) => ({ name: r.name, count: r._count.id })),
    };
  }
}
