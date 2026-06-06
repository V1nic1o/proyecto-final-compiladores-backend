/**
 * Si no hay experiencias con fechas, se infieren años mínimos a partir del texto del rol
 * (p. ej. CV XML/JSON con `especialidad` o `rol_actual` sin periodo).
 * Valores conservadores para no inflar artificialmente el matching.
 */
export type ExperienceLikeForInference = {
  readonly startDate: Date | null;
  readonly role: string | null;
};

function impliedYearsFromRoleText(role: string): number {
  const r = role.trim();
  if (!r) {
    return 0;
  }
  if (/\b(senior|sr\.?|staff|principal|lead)\b/i.test(r)) {
    return 5;
  }
  if (/\b(semi[\s-]?senior|semi[\s-]?sr|mid|medior|especialista)\b/i.test(r)) {
    return 3;
  }
  if (/\b(junior|jr\.?|trainee|becari|intern)\b/i.test(r)) {
    return 1;
  }
  return 0;
}

/** Solo aplica cuando ninguna fila tiene `startDate` (no se mezcla con años reales). */
export function inferImpliedYearsWhenNoDatedExperience(
  experiences: ReadonlyArray<ExperienceLikeForInference>,
): number {
  if (!experiences.length) {
    return 0;
  }
  if (experiences.some((e) => e.startDate)) {
    return 0;
  }
  let max = 0;
  for (const e of experiences) {
    max = Math.max(max, impliedYearsFromRoleText(e.role ?? ''));
  }
  return max;
}
