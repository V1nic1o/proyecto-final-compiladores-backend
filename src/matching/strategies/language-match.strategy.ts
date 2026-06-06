/**
 * Normalización estable para comparar requisitos de idioma en vacante vs líneas del CV.
 */
export function normalizeLanguageLabel(value: string): string {
  return value.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ');
}

/** Palabras ancla para relacionar requisitos en español/inglés. */
function languageAnchors(label: string): Set<string> {
  const n = normalizeLanguageLabel(label);
  const anchors = new Set<string>();
  if (/\bing(lés|les|lish)?\b/u.test(n) || /\benglish\b/u.test(n)) {
    anchors.add('english');
  }
  if (/\binglés|\bingles\b/u.test(n)) {
    anchors.add('english');
  }
  if (/\bespañol|espanol|spanish\b/u.test(n)) {
    anchors.add('spanish');
  }
  if (/\bfrancés|frances|french\b/u.test(n)) {
    anchors.add('french');
  }
  if (/\bportugu(es|és)\b/u.test(n)) {
    anchors.add('portuguese');
  }
  if (anchors.size === 0 && n.length > 1) {
    anchors.add(n);
  }
  return anchors;
}

function candidateAnchors(lines: readonly string[]): Set<string> {
  const out = new Set<string>();
  for (const line of lines) {
    for (const a of languageAnchors(line)) {
      out.add(a);
    }
  }
  return out;
}

/**
 * Puntuación 0–100 para el eje idiomas vs requisitos de la vacante.
 */
export function computeLanguageAxisScore(
  candidateLanguages: readonly string[],
  requiredLanguages: readonly string[],
): number {
  if (!requiredLanguages.length) {
    return 100;
  }

  const candAnchors = candidateAnchors(candidateLanguages);
  let hits = 0;

  for (const req of requiredLanguages) {
    const reqNorm = normalizeLanguageLabel(req);
    if (!reqNorm) {
      continue;
    }
    const anchors = languageAnchors(req);
    let matched = false;
    for (const a of anchors) {
      if (candAnchors.has(a)) {
        matched = true;
        break;
      }
    }
    if (!matched) {
      for (const line of candidateLanguages) {
        const ln = normalizeLanguageLabel(line);
        if (ln.includes(reqNorm) || reqNorm.includes(ln)) {
          matched = true;
          break;
        }
      }
    }
    if (matched) {
      hits++;
    }
  }

  return (hits / requiredLanguages.length) * 100;
}

export function listMissingRequiredLanguages(
  candidateLanguages: readonly string[],
  requiredLanguages: readonly string[],
): string[] {
  if (!requiredLanguages.length) {
    return [];
  }

  const candAnchors = candidateAnchors(candidateLanguages);
  const missing: string[] = [];

  for (const req of requiredLanguages) {
    const reqNorm = normalizeLanguageLabel(req);
    if (!reqNorm) {
      continue;
    }
    const anchors = languageAnchors(req);
    let matched = false;
    for (const a of anchors) {
      if (candAnchors.has(a)) {
        matched = true;
        break;
      }
    }
    if (!matched) {
      for (const line of candidateLanguages) {
        const ln = normalizeLanguageLabel(line);
        if (ln.includes(reqNorm) || reqNorm.includes(ln)) {
          matched = true;
          break;
        }
      }
    }
    if (!matched) {
      missing.push(req.trim());
    }
  }

  return missing;
}
