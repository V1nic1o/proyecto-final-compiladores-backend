export const MATCH_WEIGHTS = {
  skills: 0.5,
  experience: 0.3,
  education: 0.2,
} as const;

/** Pesos cuando la vacante exige idiomas explícitos (suman 1 con language). */
export const MATCH_WEIGHTS_WITH_LANGUAGE = {
  skills: 0.42,
  experience: 0.27,
  education: 0.16,
  language: 0.15,
} as const;

/** Factor aplicado si el candidato declara una habilidad marcada como incompatible con la vacante. */
export const INCOMPATIBLE_SKILL_PENALTY = 0.82;

export type PotentialTier = 'ALTO' | 'MEDIO' | 'BAJO';

/** Métricas de matching antes de añadir la clasificación heurística. */
export interface CompatibilityBreakdownCore {
  readonly skillScore: number;
  readonly experienceScore: number;
  readonly educationScore: number;
  readonly languageScore: number;
  readonly compatibilityScore: number;
  missingRequiredSkills: string[];
  missingRequiredLanguages: string[];
  meetsMinimumYears: boolean;
  degreeRequirementMet: boolean;
  conflictingSkillDetected: boolean;
}

export interface CompatibilityBreakdown extends CompatibilityBreakdownCore {
  /** Clasificación heurística ALTO / MEDIO / BAJO (sin modelos de IA externos). */
  potentialTier: PotentialTier;
  /** Breve justificación en español para la clasificación. */
  potentialRationaleEs: string;
}

/** Cumple el 100 % de los requisitos explícitos de la vacante (skills, idiomas, años, título, sin conflicto). */
export function meetsFullVacancyRequirements(b: CompatibilityBreakdownCore): boolean {
  return (
    b.missingRequiredSkills.length === 0 &&
    b.missingRequiredLanguages.length === 0 &&
    b.meetsMinimumYears &&
    b.degreeRequirementMet &&
    !b.conflictingSkillDetected
  );
}
