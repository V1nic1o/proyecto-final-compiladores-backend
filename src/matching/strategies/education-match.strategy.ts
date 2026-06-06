/**
 * Puntuación 0–100 para el eje educación (20% del total global).
 * Sin grado requerido → puntaje máximo en este eje.
 *
 * Heurísticas orientadas a lectura «humana» de CVs: sinónimos EN/ES, título+institución,
 * raíces de dominio (computación / informática / sistemas…) y tolerancia a abreviaturas.
 */

const DEGREE_STOPWORDS = new Set([
  'en',
  'de',
  'del',
  'la',
  'las',
  'el',
  'los',
  'un',
  'una',
  'y',
  'o',
  'con',
  'por',
  'the',
  'a',
  'an',
  'of',
]);

/** Palabras de nivel académico (no bastan solas para afirmar mismo título). */
const LEVEL_MARKERS = new Set([
  'licenciatura',
  'ingenieria',
  'ingeniero',
  'maestria',
  'master',
  'doctorado',
  'doctor',
  'grado',
  'titulo',
  'bachillerato',
  'tecnico',
  'tecnologo',
]);

/** Raíces de ámbito STEM / carreras técnicas: basta coincidir la misma raíz en ambos lados. */
const DOMAIN_ROOTS = [
  'comput',
  'inform',
  'sistem',
  'softwar',
  'telecom',
  'electron',
  'mecatron',
  'datos',
  'robot',
  'matemat',
  'fisic',
  'quimic',
  'biolog',
] as const;

/** Subconjunto ICT: equivalencias «humanas» entre carreras afines de desarrollo / sistemas. */
const ICT_ROOTS = ['comput', 'inform', 'sistem', 'softwar', 'datos'] as const;

/**
 * CV sintético (`cv-plain-text.builder`) pone «Por definir» en Educación si no hay datos;
 * el mapper convierte eso en una fila tipo título|institución. No debe puntuar como
 * «casi cumple» (35) frente a un título exigido: equivale a sin estudios declarados.
 */
function isPlaceholderEducationRow(line: string): boolean {
  const n = normalizeDegree(line).replace(/\s+/g, ' ').trim();
  if (!n) {
    return true;
  }
  if (n === 'por definir' || n === 'por definir.') {
    return true;
  }
  if (/^por definir\.?\s*\|\s*sin institucion\b/.test(n)) {
    return true;
  }
  if (/^sin titulo\.?\s*\|\s*sin institucion\b/.test(n)) {
    return true;
  }
  if (/^por\s*\|\s*definir\.?$/i.test(n)) {
    return true;
  }
  return false;
}

export function computeEducationAxisScore(
  candidateDegrees: readonly string[],
  requiredDegree: string | null | undefined,
): number {
  const req = requiredDegree?.trim();
  if (!req) {
    return 100;
  }

  const clauses = splitDegreeRequirements(req);
  const meaningful = candidateDegrees.filter((d) => !isPlaceholderEducationRow(d));
  const haystack = meaningful
    .map((d) => broadenEducationText(normalizeDegree(d)))
    .filter(Boolean);

  if (haystack.length === 0) {
    return 0;
  }

  for (const clause of clauses) {
    const needle = broadenEducationText(normalizeDegree(clause));
    if (!needle) {
      continue;
    }
    for (const d of haystack) {
      if (d === needle || d.includes(needle) || needle.includes(d)) {
        return 100;
      }
      if (educationTitlesSemanticallyAlign(d, needle)) {
        return 100;
      }
    }
  }

  return 35;
}

export function normalizeDegree(value: string): string {
  return value
    .trim()
    .replace(/^[\s"'“”‘'`]+|[\s"'“”‘'`]+$/g, '')
    .replace(/\u200b|\ufeff/g, '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

/** Varias formulaciones en un solo campo (p. ej. «A o B» en líneas distintas). */
function splitDegreeRequirements(raw: string): string[] {
  const parts = raw
    .split(/[\n\r;|]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [raw.trim()];
}

/** Normaliza abreviaturas y anglicismos frecuentes en requisitos de vacante / CV. */
function broadenEducationText(norm: string): string {
  let s = ` ${norm} `;
  const pairs: [RegExp, string][] = [
    [/\bcomputer science\b/gi, ' ciencias computacion '],
    [/\bcomputing\b/gi, ' computacion '],
    [/\bcomputer engineering\b/gi, ' ingenieria computacion '],
    [/\bsoftware engineering\b/gi, ' ingenieria software '],
    [/\bdata science\b/gi, ' ciencia datos '],
    [/\b(?:ba|bs|b\.?s\.?|bachelor)\s+in\s+/gi, ' licenciatura '],
    [/\b(?:ma|ms|m\.?s\.?|master)\s+in\s+/gi, ' maestria '],
    [/\bph\.?d\.?\b/gi, ' doctorado '],
    [/\bing\.?\s+/gi, ' ingenieria '],
    [/\blic\.?\s+/gi, ' licenciatura '],
    [/\buniv\.?\b/gi, ' universidad '],
    [/\btec\.?\b/gi, ' tecnologico '],
    [/\bcs\b/gi, ' computacion '],
    [/\bstem\b/gi, ' ciencias tecnologia '],
    [/\blicenciado(a|s)?\b/gi, ' licenciatura '],
    [/\bingeniero(a|s)?\b/gi, ' ingenieria '],
  ];
  for (const [re, rep] of pairs) {
    s = s.replace(re, rep);
  }
  return s.replace(/\s+/g, ' ').trim();
}

function meaningfulWords(norm: string): string[] {
  return norm
    .split(/[^a-z0-9]+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 3 && !DEGREE_STOPWORDS.has(w));
}

function weightedTokens(norm: string): string[] {
  const raw = meaningfulWords(norm);
  const out: string[] = [];
  for (const w of raw) {
    out.push(w);
    if (LEVEL_MARKERS.has(w)) {
      out.push(w);
    }
  }
  return out;
}

function wordHitsDomainRoot(w: string): string | null {
  for (const root of DOMAIN_ROOTS) {
    if (w.startsWith(root) || w.includes(root)) {
      return root;
    }
  }
  return null;
}

/** Misma familia de carrera (p. ej. computación / informática / sistemas). */
function sharedDomainRoot(cWords: readonly string[], rWords: readonly string[]): boolean {
  const rootsC = new Set<string>();
  const rootsR = new Set<string>();
  for (const w of cWords) {
    const r = wordHitsDomainRoot(w);
    if (r) {
      rootsC.add(r);
    }
  }
  for (const w of rWords) {
    const r = wordHitsDomainRoot(w);
    if (r) {
      rootsR.add(r);
    }
  }
  for (const x of rootsC) {
    if (rootsR.has(x)) {
      return true;
    }
  }
  return false;
}

function hasLevelSignal(words: readonly string[]): boolean {
  return words.some((w) => LEVEL_MARKERS.has(w));
}

function collectIctRoots(words: readonly string[]): Set<string> {
  const out = new Set<string>();
  for (const w of words) {
    for (const root of ICT_ROOTS) {
      if (w.startsWith(root) || w.includes(root)) {
        out.add(root);
      }
    }
  }
  return out;
}

/** Misma raíz ICT o par típico (computación ↔ informática ↔ sistemas). */
function ictFamiliesAlign(cWords: readonly string[], rWords: readonly string[]): boolean {
  const C = collectIctRoots(cWords);
  const R = collectIctRoots(rWords);
  if (C.size === 0 || R.size === 0) {
    return false;
  }
  for (const a of C) {
    for (const b of R) {
      if (a === b) {
        return true;
      }
      if (areIctCrossCompatible(a, b)) {
        return true;
      }
    }
  }
  return false;
}

function areIctCrossCompatible(a: string, b: string): boolean {
  const pair = new Set([a, b]);
  if (pair.has('comput') && pair.has('inform')) {
    return true;
  }
  if (pair.has('comput') && pair.has('sistem')) {
    return true;
  }
  if (pair.has('inform') && pair.has('sistem')) {
    return true;
  }
  if (pair.has('softwar') && (pair.has('comput') || pair.has('inform') || pair.has('sistem'))) {
    return true;
  }
  if (pair.has('datos') && (pair.has('comput') || pair.has('inform') || pair.has('sistem'))) {
    return true;
  }
  return false;
}

/**
 * Heurística documental: mismo campo de estudio con distinta redacción formal
 * (p. ej. vacante «Ingeniería en Computación» vs CV «Licenciatura en Ciencias de la Computación»).
 */
function educationTitlesSemanticallyAlign(candidateNorm: string, requiredNorm: string): boolean {
  const cWords = meaningfulWords(candidateNorm);
  const rWords = meaningfulWords(requiredNorm);
  const cSet = new Set(cWords);
  const rSet = new Set(rWords);

  let intersection = 0;
  for (const w of rSet) {
    if (cSet.has(w)) {
      intersection++;
    }
  }
  if (intersection >= 2) {
    return true;
  }

  const MIN_TOKEN = 9;
  for (const w of rWords) {
    if (w.length >= MIN_TOKEN && !LEVEL_MARKERS.has(w) && candidateNorm.includes(w)) {
      return true;
    }
  }
  for (const w of cWords) {
    if (w.length >= MIN_TOKEN && !LEVEL_MARKERS.has(w) && requiredNorm.includes(w)) {
      return true;
    }
  }

  const seq = requiredNorm.split(/\s+/).filter((t) => t.length > 0);
  for (let n = 3; n <= Math.min(6, seq.length); n++) {
    for (let i = 0; i + n <= seq.length; i++) {
      const phrase = seq.slice(i, i + n).join(' ');
      if (phrase.replace(/\s/g, '').length >= 10 && candidateNorm.includes(phrase)) {
        return true;
      }
    }
  }

  const wc = weightedTokens(candidateNorm);
  const wr = weightedTokens(requiredNorm);
  const wcSet = new Set(wc);
  let wInter = 0;
  for (const w of new Set(wr)) {
    if (wcSet.has(w)) {
      wInter++;
    }
  }
  const denom = new Set([...wc, ...wr]).size;
  if (denom > 0 && wInter / denom >= 0.35) {
    return true;
  }

  const cLevel = hasLevelSignal(cWords);
  const rLevel = hasLevelSignal(rWords);
  if (sharedDomainRoot(cWords, rWords) && (intersection >= 1 || (cLevel && rLevel))) {
    return true;
  }

  if (cLevel && rLevel && ictFamiliesAlign(cWords, rWords)) {
    return true;
  }

  return false;
}
