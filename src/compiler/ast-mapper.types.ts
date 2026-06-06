import type { Prisma } from '@prisma/client';

export interface ExperienceMappedRow {
  readonly company: string;
  readonly role: string;
  readonly startDate: Date | null;
  readonly endDate: Date | null;
  readonly description: string | null;
}

export interface EducationMappedRow {
  readonly institution: string;
  readonly degree: string;
  readonly startDate: Date | null;
  readonly endDate: Date | null;
}

export interface SkillMappedRow {
  readonly name: string;
}

export interface MappedCvPayload {
  readonly name: string;
  readonly email: string;
  readonly phone: string | null;
  /** Idiomas declarados en la sección Idiomas del CV. */
  readonly languages: readonly string[];
  readonly experiences: ExperienceMappedRow[];
  readonly education: EducationMappedRow[];
  readonly skills: SkillMappedRow[];
  readonly analysis: {
    readonly rawText: string;
    readonly astJson: Prisma.InputJsonValue;
    readonly compatibilityScore: number | null;
    readonly semanticErrors: Prisma.InputJsonValue | null;
  };
}
