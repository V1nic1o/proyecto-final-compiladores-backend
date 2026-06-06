import { Injectable, NotFoundException } from '@nestjs/common';
import type { Candidate, CvUploadSource, Prisma } from '@prisma/client';
import type { CompilerErrorPayload } from '../common/errors/compiler-error';
import type { MappedCvPayload } from '../compiler/ast-mapper.types';
import { PrismaService } from '../database/prisma.service';

export type CandidateWithRelations = Candidate & {
  experiences: Prisma.ExperienceGetPayload<object>[];
  education: Prisma.EducationGetPayload<object>[];
  skills: Prisma.SkillGetPayload<object>[];
  analyses: Prisma.AnalysisGetPayload<object>[];
};

export type CandidateForMatching = Candidate & {
  skills: Prisma.SkillGetPayload<object>[];
  experiences: Prisma.ExperienceGetPayload<object>[];
  education: Prisma.EducationGetPayload<object>[];
};

@Injectable()
export class CandidatesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async saveMappedCv(
    payload: MappedCvPayload,
    vacancyId: string,
    cvUploadSource: CvUploadSource,
  ): Promise<CandidateWithRelations> {
    return this.prisma.$transaction(async (tx) => {
      const vacancy = await tx.vacancy.findUnique({ where: { id: vacancyId } });
      if (!vacancy) {
        throw new NotFoundException(`Vacante ${vacancyId} no encontrada`);
      }

      const candidate = await tx.candidate.upsert({
        where: { email: payload.email },
        create: {
          name: payload.name,
          email: payload.email,
          phone: payload.phone,
          languages: [...payload.languages],
        },
        update: {
          name: payload.name,
          phone: payload.phone,
          languages: [...payload.languages],
        },
      });

      await tx.experience.deleteMany({ where: { candidateId: candidate.id } });
      await tx.education.deleteMany({ where: { candidateId: candidate.id } });
      await tx.skill.deleteMany({ where: { candidateId: candidate.id } });
      await tx.analysis.deleteMany({ where: { candidateId: candidate.id } });

      if (payload.experiences.length > 0) {
        await tx.experience.createMany({
          data: payload.experiences.map((e) => ({
            candidateId: candidate.id,
            company: e.company,
            role: e.role,
            startDate: e.startDate,
            endDate: e.endDate,
            description: e.description,
          })),
        });
      }

      if (payload.education.length > 0) {
        await tx.education.createMany({
          data: payload.education.map((e) => ({
            candidateId: candidate.id,
            institution: e.institution,
            degree: e.degree,
            startDate: e.startDate,
            endDate: e.endDate,
          })),
        });
      }

      if (payload.skills.length > 0) {
        await tx.skill.createMany({
          data: payload.skills.map((s) => ({
            candidateId: candidate.id,
            name: s.name,
          })),
          skipDuplicates: true,
        });
      }

      await tx.analysis.create({
        data: {
          candidateId: candidate.id,
          rawText: payload.analysis.rawText,
          astJson: payload.analysis.astJson,
          compatibilityScore: payload.analysis.compatibilityScore,
          semanticErrors: payload.analysis.semanticErrors ?? undefined,
        },
      });

      await tx.application.upsert({
        where: {
          vacancyId_candidateId: { vacancyId, candidateId: candidate.id },
        },
        create: { vacancyId, candidateId: candidate.id, cvUploadSource },
        update: { cvUploadSource },
      });

      return tx.candidate.findUniqueOrThrow({
        where: { id: candidate.id },
        include: {
          experiences: true,
          education: true,
          skills: true,
          analyses: { orderBy: { id: 'desc' } },
        },
      });
    });
  }

  /**
   * Registra postulación y candidato aunque el compilador haya fallado: conserva texto crudo,
   * perfil mínimo (email + nombre heurístico) y registro de error en `analyses`.
   */
  async saveFailedParseApplication(params: {
    rawText: string;
    vacancyId: string;
    email: string;
    displayName: string;
    compilerPayload: CompilerErrorPayload;
    cvUploadSource: CvUploadSource;
  }): Promise<CandidateWithRelations> {
    return this.prisma.$transaction(async (tx) => {
      const vacancy = await tx.vacancy.findUnique({ where: { id: params.vacancyId } });
      if (!vacancy) {
        throw new NotFoundException(`Vacante ${params.vacancyId} no encontrada`);
      }

      const email = params.email.trim().toLowerCase();
      const candidate = await tx.candidate.upsert({
        where: { email },
        create: {
          name: params.displayName.trim().slice(0, 200) || 'Candidato',
          email,
          phone: null,
          languages: [],
        },
        update: {
          name: params.displayName.trim().slice(0, 200) || 'Candidato',
        },
      });

      await tx.experience.deleteMany({ where: { candidateId: candidate.id } });
      await tx.education.deleteMany({ where: { candidateId: candidate.id } });
      await tx.skill.deleteMany({ where: { candidateId: candidate.id } });
      await tx.analysis.deleteMany({ where: { candidateId: candidate.id } });

      const errJson = {
        _parseStatus: 'FAILED',
        compilerError: params.compilerPayload,
      } as unknown as Prisma.InputJsonValue;

      await tx.analysis.create({
        data: {
          candidateId: candidate.id,
          rawText: params.rawText.trim(),
          astJson: errJson,
          compatibilityScore: null,
          semanticErrors: {
            compilerError: params.compilerPayload,
            parseIncomplete: true,
          } as unknown as Prisma.InputJsonValue,
        },
      });

      await tx.application.upsert({
        where: {
          vacancyId_candidateId: { vacancyId: params.vacancyId, candidateId: candidate.id },
        },
        create: {
          vacancyId: params.vacancyId,
          candidateId: candidate.id,
          cvUploadSource: params.cvUploadSource,
        },
        update: { cvUploadSource: params.cvUploadSource },
      });

      return tx.candidate.findUniqueOrThrow({
        where: { id: candidate.id },
        include: {
          experiences: true,
          education: true,
          skills: true,
          analyses: { orderBy: { id: 'desc' } },
        },
      });
    });
  }

  /** Candidatos que postularon a la vacante, con la forma de subida del CV en esa postulación. */
  async findApplicantsForMatchingByVacancy(
    vacancyId: string,
  ): Promise<{ candidate: CandidateForMatching; cvUploadSource: CvUploadSource }[]> {
    const apps = await this.prisma.application.findMany({
      where: { vacancyId },
      include: {
        candidate: {
          include: {
            skills: true,
            experiences: true,
            education: true,
          },
        },
      },
      orderBy: { appliedAt: 'asc' },
    });
    return apps.map((a) => ({
      candidate: a.candidate,
      cvUploadSource: a.cvUploadSource,
    }));
  }

  async findSummariesByVacancyId(
    vacancyId: string,
  ): Promise<
    Array<{
      id: string;
      name: string;
      email: string;
      phone: string | null;
      createdAt: Date;
      updatedAt: Date;
      counts: { skills: number; experiences: number; education: number };
    }>
  > {
    const vacancy = await this.prisma.vacancy.findUnique({ where: { id: vacancyId } });
    if (!vacancy) {
      throw new NotFoundException(`Vacante ${vacancyId} no encontrada`);
    }

    const rows = await this.prisma.candidate.findMany({
      where: {
        applications: { some: { vacancyId } },
      },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            skills: true,
            experiences: true,
            education: true,
          },
        },
      },
    });
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      phone: r.phone,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      counts: {
        skills: r._count.skills,
        experiences: r._count.experiences,
        education: r._count.education,
      },
    }));
  }

  async findByIdWithRelations(id: string): Promise<CandidateWithRelations | null> {
    return this.prisma.candidate.findUnique({
      where: { id },
      include: {
        experiences: true,
        education: true,
        skills: true,
        analyses: { orderBy: { id: 'desc' }, take: 5 },
      },
    });
  }

  async findLatestAnalysisByCandidateId(
    candidateId: string,
  ): Promise<{ astJson: unknown; rawText: string } | null> {
    const row = await this.prisma.analysis.findFirst({
      where: { candidateId },
      orderBy: { id: 'desc' },
      select: { astJson: true, rawText: true },
    });
    if (!row) {
      return null;
    }
    return { astJson: row.astJson as unknown, rawText: row.rawText };
  }
}
