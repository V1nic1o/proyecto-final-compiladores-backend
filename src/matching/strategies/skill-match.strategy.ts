/** Normaliza etiquetas de habilidad para comparación estable. */
export function normalizeSkillLabel(skill: string): string {
  return skill.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Puntuación 0–100: proporción de requiredSkills cubiertas por el candidato (coincidencia exacta normalizada).
 */
export function computeSkillMatchScore(
  candidateSkills: readonly string[],
  requiredSkills: readonly string[],
): number {
  if (requiredSkills.length === 0) {
    return 100;
  }

  const cand = new Set(candidateSkills.map((s) => normalizeSkillLabel(s)));

  let hits = 0;
  for (const req of requiredSkills) {
    const key = normalizeSkillLabel(req);
    if (!key) {
      continue;
    }
    if (cand.has(key)) {
      hits++;
      continue;
    }
    let fuzzy = false;
    for (const c of cand) {
      if (c.includes(key) || key.includes(c)) {
        fuzzy = true;
        break;
      }
    }
    if (fuzzy) {
      hits++;
    }
  }

  return (hits / requiredSkills.length) * 100;
}

/** Lista habilidades requeridas por la vacante que el candidato no cubre (tras misma heurística que el score). */
export function listMissingRequiredSkills(
  candidateSkills: readonly string[],
  requiredSkills: readonly string[],
): string[] {
  if (requiredSkills.length === 0) {
    return [];
  }

  const cand = new Set(candidateSkills.map((s) => normalizeSkillLabel(s)));
  const missing: string[] = [];

  for (const req of requiredSkills) {
    const key = normalizeSkillLabel(req);
    if (!key) {
      continue;
    }
    if (cand.has(key)) {
      continue;
    }
    let fuzzy = false;
    for (const c of cand) {
      if (c.includes(key) || key.includes(c)) {
        fuzzy = true;
        break;
      }
    }
    if (!fuzzy) {
      missing.push(req.trim());
    }
  }

  return missing;
}
