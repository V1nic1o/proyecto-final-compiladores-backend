import type { CompatibilityBreakdown, CompatibilityBreakdownCore } from './matching.types';

/** Clasificación simple tipo «IA ligera»: reglas sobre scores y requisitos (sin modelos externos). */
export function computePotentialClassification(b: CompatibilityBreakdownCore): Pick<
  CompatibilityBreakdown,
  'potentialTier' | 'potentialRationaleEs'
> {
  const reasons: string[] = [];

  if (b.conflictingSkillDetected) {
    reasons.push('declara habilidad marcada como incompatible con la vacante');
    return { potentialTier: 'BAJO', potentialRationaleEs: reasons.join('; ') };
  }
  if (!b.meetsMinimumYears) {
    reasons.push('no alcanza años mínimos de experiencia exigidos');
    return { potentialTier: 'BAJO', potentialRationaleEs: reasons.join('; ') };
  }
  if (!b.degreeRequirementMet) {
    reasons.push('no cumple el título requerido');
    if (b.compatibilityScore < 55) {
      return { potentialTier: 'BAJO', potentialRationaleEs: reasons.join('; ') };
    }
  }

  const missingSkills = b.missingRequiredSkills.length;
  const missingLangs = b.missingRequiredLanguages.length;
  const score = b.compatibilityScore;

  if (score >= 82 && missingSkills === 0 && missingLangs === 0 && b.degreeRequirementMet) {
    reasons.push('compatibilidad alta y requisitos duros cubiertos');
    return { potentialTier: 'ALTO', potentialRationaleEs: reasons.join('; ') };
  }

  if (score >= 68 && missingSkills <= 1 && missingLangs === 0) {
    reasons.push('buen encaje con a lo sumo un skill requerido pendiente');
    return { potentialTier: 'MEDIO', potentialRationaleEs: reasons.join('; ') };
  }

  if (score < 48 || missingSkills >= 4) {
    reasons.push('compatibilidad baja o demasiados skills requeridos sin evidencia');
    return { potentialTier: 'BAJO', potentialRationaleEs: reasons.join('; ') };
  }

  if (score >= 58) {
    reasons.push('encaje moderado; conviene revisar faltantes');
    return { potentialTier: 'MEDIO', potentialRationaleEs: reasons.join('; ') };
  }

  reasons.push('encaje débil respecto a la vacante');
  return { potentialTier: 'BAJO', potentialRationaleEs: reasons.join('; ') };
}
