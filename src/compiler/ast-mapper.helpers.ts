import { AstNodeKind, type AstNode } from './interfaces/ast-node.interface';
import { SKILL_TAG_PATTERN } from './shared/grammar.constants';

const YEAR_ONLY = /\b(19|20)\d{2}\b/;
const RANGE_PRESENT =
  /\b(?<from>\d{4})\s*[-–—]\s*(?<to>\d{4}|present|presente|actual|current|now)\b/i;

/** "Enero 2020 – Presente" / "Jan 2016 – Dec 2019" (currículums reales en español o inglés). */
const MONTH_YEAR_THEN_RANGE =
  /\b(?:enero|ene\.?|febrero|feb\.?|marzo|mar\.?|abril|abr\.?|mayo|may\.?|junio|jun\.?|julio|jul\.?|agosto|ago\.?|septiembre|sep(tiembre)?\.?|setiembre|octubre|oct\.?|noviembre|nov\.?|diciembre|dic\.?|january|jan\.?|february|feb\.?|march|mar\.?|april|apr\.?|may|june|jun\.?|july|jul\.?|august|aug\.?|september|sep\.?|october|oct\.?|november|nov\.?|december|dec\.?)[a-záéíóúñ]*\.?\s+(?<from>\d{4})\s*[-–—]\s*(?<to>\d{4}|present|presente|actual|current|now)\b/iu;

/** "Marzo 2016 – Diciembre 2019" (mes+año a ambos lados). */
const MONTH_YEAR_TO_MONTH_YEAR_RANGE =
  /\b(?:enero|ene\.?|febrero|feb\.?|marzo|mar\.?|abril|abr\.?|mayo|may\.?|junio|jun\.?|julio|jul\.?|agosto|ago\.?|septiembre|sep(tiembre)?\.?|setiembre|octubre|oct\.?|noviembre|nov\.?|diciembre|dic\.?|january|jan\.?|february|feb\.?|march|mar\.?|april|apr\.?|may|june|jun\.?|july|jul\.?|august|aug\.?|september|sep\.?|october|oct\.?|november|nov\.?|december|dec\.?)[a-záéíóúñ]*\.?\s+(?<from>\d{4})\s*[-–—]\s*(?:enero|ene\.?|febrero|feb\.?|marzo|mar\.?|abril|abr\.?|mayo|may\.?|junio|jun\.?|julio|jul\.?|agosto|ago\.?|septiembre|sep(tiembre)?\.?|setiembre|octubre|oct\.?|noviembre|nov\.?|diciembre|dic\.?|january|jan\.?|february|feb\.?|march|mar\.?|april|apr\.?|may|june|jun\.?|july|jul\.?|august|aug\.?|september|sep\.?|october|oct\.?|november|nov\.?|december|dec\.?)[a-záéíóúñ]*\.?\s+(?<to>\d{4})\b/iu;

/** Trim interior spaces y normaliza saltos. */
export function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export function findBranch(root: AstNode, kind: AstNodeKind): AstNode | undefined {
  if (root.kind !== AstNodeKind.CV) {
    return undefined;
  }
  return root.children?.find((c) => c.kind === kind);
}

export function parseYearDate(text: string): Date | null {
  const m = YEAR_ONLY.exec(text);
  if (!m) {
    return null;
  }
  const y = Number(m[0]);
  if (!Number.isFinite(y)) {
    return null;
  }
  return new Date(Date.UTC(y, 0, 1));
}

function parseRangeFromMatch(m: RegExpExecArray): { start: Date | null; end: Date | null } {
  const from = Number(m.groups?.['from']);
  const start = Number.isFinite(from) ? new Date(Date.UTC(from, 0, 1)) : null;
  const rawTo = m.groups?.['to'] ?? '';
  const tl = rawTo.toLowerCase();
  if (/present|presente|actual|current|now/.test(tl)) {
    return { start, end: null };
  }
  const to = Number(rawTo);
  const end = Number.isFinite(to) ? new Date(Date.UTC(to, 11, 31)) : null;
  return { start, end };
}

export function parseRangeFromLine(line: string): { start: Date | null; end: Date | null } {
  const m1 = RANGE_PRESENT.exec(line);
  if (m1?.groups?.['from']) {
    return parseRangeFromMatch(m1);
  }
  const m2 = MONTH_YEAR_THEN_RANGE.exec(line);
  if (m2?.groups?.['from']) {
    return parseRangeFromMatch(m2);
  }
  const m3 = MONTH_YEAR_TO_MONTH_YEAR_RANGE.exec(line);
  if (m3?.groups?.['from'] && m3.groups['to']) {
    return parseRangeFromMatch(m3 as RegExpExecArray);
  }
  const closed = /\b(?<from>\d{4})\s*[-–—]\s*(?<to>\d{4})\b/.exec(line);
  if (closed?.groups?.['from'] && closed.groups['to']) {
    return parseRangeFromMatch(closed as RegExpExecArray);
  }
  return { start: null, end: null };
}

/** Habilidades reconocidas en texto libre (p. ej. "TypeScript, React, Node.js" en una sola línea). */
export function collectSkillLexemesFromBlob(blob: string): string[] {
  if (!blob.trim()) {
    return [];
  }
  const re = new RegExp(SKILL_TAG_PATTERN.source, 'giu');
  const seen = new Set<string>();
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(blob)) !== null) {
    const name = normalizeWhitespace(m[0]);
    const k = name.toLowerCase();
    if (name && !seen.has(k)) {
      seen.add(k);
      out.push(name);
    }
  }
  return out;
}

/** Primer correo «estricto» en texto plano (respaldo si el AST no etiquetó IDENTIFIER/email). */
export function extractFirstEmailFromText(text: string): string | null {
  const re = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/;
  const m = text.match(re);
  return m ? m[0].trim().toLowerCase() : null;
}

const MONTH_NAME =
  /\b(enero|ene\.?|febrero|feb\.?|marzo|mar\.?|abril|abr\.?|mayo|may\.?|junio|jun\.?|julio|jul\.?|agosto|ago\.?|septiembre|sep(tiembre)?\.?|setiembre|octubre|oct\.?|noviembre|nov\.?|diciembre|dic\.?|january|jan\.?|february|feb\.?|march|mar\.?|april|apr\.?|may|june|jun\.?|july|jul\.?|august|aug\.?|september|sep\.?|october|oct\.?|november|nov\.?|december|dec\.?)\b/giu;

function stripMonthNames(s: string): string {
  const re = new RegExp(MONTH_NAME.source, 'giu');
  return s.replace(re, '').trim();
}

function textBeforeFirstCalendarYear(line: string): string {
  const m = /\b(19|20)\d{2}\b/.exec(line);
  if (!m || m.index === undefined) {
    return line.trim();
  }
  return line.slice(0, m.index).trim();
}

export function collectLines(nodes: readonly AstNode[] | undefined): string[] {
  if (!nodes) {
    return [];
  }
  const out: string[] = [];
  for (const n of nodes) {
    if (
      (n.kind === AstNodeKind.TEXT_LINE ||
        n.kind === AstNodeKind.IDENTIFIER ||
        n.kind === AstNodeKind.SKILL_ITEM) &&
      n.value
    ) {
      const t = normalizeWhitespace(n.value);
      if (t) {
        out.push(t);
      }
    }
  }
  return out;
}

/**
 * Une líneas del bloque experiencia en párrafos.
 * Evita partir en una línea que es solo rango de fechas (p. ej. debajo de «Rol | Empresa»),
 * porque dejaba el párrafo anterior sin años y el ranking caía a 0 en experiencia.
 */
export function splitExperienceParagraphs(lines: string[]): string[][] {
  if (lines.length === 0) {
    return [];
  }
  const blocks: string[][] = [];
  let current: string[] = [];

  for (const line of lines) {
    const joined = current.join(' ');
    const blockHasRange = current.length > 0 && !!parseRangeFromLine(joined).start;
    const lineHasRange = !!parseRangeFromLine(line).start;

    // Nuevo empleo: línea con | sin fechas cuando el bloque actual ya tiene rango.
    if (blockHasRange && /\|/.test(line) && !lineHasRange) {
      blocks.push(current);
      current = [line];
      continue;
    }

    const separatorInLine = /(?:[—–-]|\|)/.test(line);
    const looksLikeHeader =
      separatorInLine && (YEAR_ONLY.test(line) || /present|presente|actual|current|now/i.test(line));

    if (looksLikeHeader && current.length > 0) {
      const prefixCore = stripMonthNames(textBeforeFirstCalendarYear(line)).replace(/\s+/g, '');
      const isProbablyDateOnlyLine = lineHasRange && prefixCore.length < 8;
      if (isProbablyDateOnlyLine) {
        current.push(line);
      } else {
        blocks.push(current);
        current = [line];
      }
      continue;
    }

    current.push(line);
  }
  if (current.length > 0) {
    blocks.push(current);
  }
  return blocks.length > 0 ? blocks : [lines];
}
