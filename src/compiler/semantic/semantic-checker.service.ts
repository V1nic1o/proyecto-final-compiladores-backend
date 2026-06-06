import { Injectable } from '@nestjs/common';
import { CompilerError } from '../../common/errors/compiler-error';
import { CompilerPhase } from '../../common/errors/compiler-phase.enum';
import { AstNodeKind, type AstNode, type SourceSpan } from '../interfaces/ast-node.interface';
import { TokenType } from '../interfaces/token.interface';
import { collectLines, findBranch, normalizeWhitespace } from '../ast-mapper.helpers';
import { CERTIFICATION_KEYWORD_PATTERN } from '../shared/grammar.constants';
import {
  SymbolKind,
  type SymbolEntry,
  type SymbolTable,
} from '../interfaces/symbol-table.interface';

const RANGE_PATTERN =
  /\b(?<a>\d{4})\s*[-–—]\s*(?<b>\d{4}|present|presente|actual|current|now)\b/i;

/** Rango con ambos años numéricos (solapes y suma acumulada; excluye «present»). */
const EXP_CLOSED_YEAR_RANGE = /\b(?<a>\d{4})\s*[-–—]\s*(?<b>\d{4})\b/g;

const YEAR_TOKEN = /\b(19|20)\d{2}\b/g;

/** Suma de duraciones declaradas en experiencia: umbral heurístico (años). */
const MAX_PLAUSIBLE_CUMULATIVE_EXP_YEARS = 70;

@Injectable()
export class SemanticCheckerService {
  analyze(ast: AstNode): { symbolTable: SymbolTable } {
    const entries = new Map<string, SymbolEntry>();

    try {
      this.validateDuplicateCertifications(ast);
      this.visitNode(ast, entries);
      this.validateAgeVersusEducation(ast);
      this.validateExperienceIntervalSemantics(ast);
    } catch (cause) {
      if (CompilerError.isCompilerError(cause)) {
        throw cause;
      }
      throw new CompilerError(
        'Fallo interno durante el análisis semántico.',
        CompilerPhase.SEMANTIC,
        'SEM_INTERNAL_SEMANTIC_FAILURE',
        { cause },
      );
    }

    return {
      symbolTable: {
        entries,
      },
    };
  }

  private visitNode(node: AstNode, entries: Map<string, SymbolEntry>): void {
    switch (node.kind) {
      case AstNodeKind.CV:
        node.children?.forEach((c) => this.visitNode(c, entries));
        break;

      case AstNodeKind.DATOS_PERSONALES:
        this.validatePersonalAge(node);
        this.registerContactSymbols(node, entries);
        break;

      case AstNodeKind.HABILIDADES:
        this.registerSkillSymbols(node, entries);
        break;

      case AstNodeKind.EXPERIENCIA:
        this.validateExperienceDates(node);
        this.registerBlockSymbols(node, entries, SymbolKind.EXPERIENCE);
        break;

      case AstNodeKind.EDUCACION:
        this.validateEducationDates(node);
        this.registerBlockSymbols(node, entries, SymbolKind.EDUCATION);
        break;

      case AstNodeKind.IDIOMAS:
        this.registerLanguageSymbols(node, entries);
        break;

      default:
        break;
    }
  }

  private registerContactSymbols(section: AstNode, entries: Map<string, SymbolEntry>): void {
    section.children?.forEach((child) => {
      if (child.kind === AstNodeKind.IDENTIFIER && child.value) {
        const key = `contact:${child.value.toLowerCase()}`;
        entries.set(key, {
          kind: SymbolKind.CONTACT,
          key,
          definingNode: child,
        });
      }
    });
  }

  private registerSkillSymbols(section: AstNode, entries: Map<string, SymbolEntry>): void {
    const seen = new Set<string>();
    section.children?.forEach((child) => {
      if (child.kind !== AstNodeKind.SKILL_ITEM || !child.value) {
        return;
      }
      const normalized = child.value.trim().toLowerCase();
      if (!normalized) {
        return;
      }
      if (seen.has(normalized)) {
        throw new CompilerError(
          `Habilidad duplicada en la sección: "${child.value.trim()}".`,
          CompilerPhase.SEMANTIC,
          'SEM_DUPLICATE_SKILL',
          this.spanToLocation(child.span),
        );
      }
      seen.add(normalized);
      const key = `skill:${normalized}`;
      entries.set(key, {
        kind: SymbolKind.SKILL,
        key,
        definingNode: child,
      });
    });
  }

  private validatePersonalAge(section: AstNode): void {
    section.children?.forEach((child) => {
      if (child.kind !== AstNodeKind.TEXT_LINE || !child.value) {
        return;
      }
      const meta = child.meta as { tokenType?: TokenType } | undefined;
      const mentionsAge =
        meta?.tokenType === TokenType.AGE_DECLARATION ||
        /(?:^|\s)(?:edad|age)\s*:\s*\d{1,3}\b/i.test(child.value);
      if (!mentionsAge) {
        return;
      }
      const match = /(?:edad|age)\s*:\s*(\d{1,3})/i.exec(child.value);
      if (!match?.[1]) {
        return;
      }
      const age = Number(match[1]);
      if (!Number.isFinite(age) || age < 16 || age > 99) {
        throw new CompilerError(
          `Edad fuera del rango permitido (16–99): ${match[1]}.`,
          CompilerPhase.SEMANTIC,
          'SEM_AGE_OUT_OF_RANGE',
          this.spanToLocation(child.span),
        );
      }
    });
  }

  private registerBlockSymbols(
    section: AstNode,
    entries: Map<string, SymbolEntry>,
    kind: SymbolKind.EXPERIENCE | SymbolKind.EDUCATION,
  ): void {
    section.children?.forEach((child, index) => {
      const key = `${kind.toLowerCase()}:${section.value ?? 'section'}:${index}`;
      entries.set(key, {
        kind,
        key,
        definingNode: child,
      });
    });
  }

  private validateExperienceDates(section: AstNode): void {
    section.children?.forEach((child) => {
      if (child.kind !== AstNodeKind.TEXT_LINE || !child.value) {
        return;
      }
      const line = child.value;
      const match = RANGE_PATTERN.exec(line);
      if (!match?.groups) {
        return;
      }
      const startYear = Number(match.groups['a']);
      const endRaw = match.groups['b'].toLowerCase();
      if (/present|current|now/.test(endRaw)) {
        return;
      }
      const endYear = Number(endRaw);
      if (Number.isFinite(startYear) && Number.isFinite(endYear) && startYear > endYear) {
        throw new CompilerError(
          `Rango de experiencia inválido: el año inicial (${startYear}) es posterior al final (${endYear}).`,
          CompilerPhase.SEMANTIC,
          'SEM_EXP_INVALID_YEAR_RANGE',
          this.spanToLocation(child.span),
        );
      }
    });
  }

  private validateEducationDates(section: AstNode): void {
    /** Solo años calendario 19xx/20xx (evita teléfonos, DPI, carnets u otras cifras de 4 dígitos). */
    const academicYearLike = /\b(19|20)\d{2}\b/g;
    section.children?.forEach((child) => {
      if (child.kind !== AstNodeKind.TEXT_LINE || !child.value) {
        return;
      }
      const line = child.value;
      academicYearLike.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = academicYearLike.exec(line)) !== null) {
        const y = Number(m[0]);
        if (y > new Date().getFullYear() + 1) {
          throw new CompilerError(
            `Fecha académica poco plausible: ${y}.`,
            CompilerPhase.SEMANTIC,
            'SEM_EDU_YEAR_IMPLAUSIBLE',
            this.spanToLocation(child.span),
          );
        }
      }
    });
  }

  /**
   * Reglas adicionales sobre rangos de años en experiencia: solapes, suma acumulada implausible,
   * y coherencia mínima frente al primer año citado en educación (heurística documental).
   */
  private validateExperienceIntervalSemantics(ast: AstNode): void {
    const exp = findBranch(ast, AstNodeKind.EXPERIENCIA);
    if (!exp) {
      return;
    }
    const intervals = this.collectClosedYearIntervalsFromExperience(exp);
    this.assertNoOverlappingExperienceYearRanges(intervals);
    this.assertPlausibleCumulativeExperienceYears(intervals);
    const edu = findBranch(ast, AstNodeKind.EDUCACION);
    if (edu) {
      this.assertExperienceNotBeforeFirstEducationYear(edu, intervals);
    }
  }

  private collectClosedYearIntervalsFromExperience(
    section: AstNode,
  ): { readonly start: number; readonly end: number; readonly span?: SourceSpan }[] {
    const blob = collectLines(section.children).join(' ');
    const out: { start: number; end: number; span?: SourceSpan }[] = [];
    EXP_CLOSED_YEAR_RANGE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = EXP_CLOSED_YEAR_RANGE.exec(blob)) !== null) {
      const a = Number(m.groups?.['a']);
      const b = Number(m.groups?.['b']);
      if (!Number.isFinite(a) || !Number.isFinite(b) || a > b) {
        continue;
      }
      out.push({ start: a, end: b, span: undefined });
    }
    return out;
  }

  private assertNoOverlappingExperienceYearRanges(
    intervals: readonly { start: number; end: number; span?: SourceSpan }[],
  ): void {
    if (intervals.length < 2) {
      return;
    }
    const sorted = [...intervals].sort((x, y) => x.start - y.start);
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1]!;
      const cur = sorted[i]!;
      if (cur.start < prev.end) {
        throw new CompilerError(
          `Inconsistencia semántica: rangos de años de experiencia solapados (${prev.start}–${prev.end} y ${cur.start}–${cur.end}).`,
          CompilerPhase.SEMANTIC,
          'SEM_EXP_OVERLAPPING_YEAR_RANGES',
          this.spanToLocation(cur.span),
        );
      }
    }
  }

  private assertPlausibleCumulativeExperienceYears(
    intervals: readonly { start: number; end: number; span?: SourceSpan }[],
  ): void {
    if (intervals.length === 0) {
      return;
    }
    let sum = 0;
    for (const it of intervals) {
      sum += it.end - it.start;
    }
    if (sum < 0) {
      throw new CompilerError(
        'Inconsistencia semántica: la suma de duraciones de experiencia (años) es negativa.',
        CompilerPhase.SEMANTIC,
        'SEM_EXP_NEGATIVE_CUMULATIVE_YEARS',
        this.spanToLocation(intervals[0]?.span),
      );
    }
    if (sum > MAX_PLAUSIBLE_CUMULATIVE_EXP_YEARS) {
      throw new CompilerError(
        `Inconsistencia semántica: la suma de años declarados en experiencia (${sum}) supera el umbral plausible (${MAX_PLAUSIBLE_CUMULATIVE_EXP_YEARS}).`,
        CompilerPhase.SEMANTIC,
        'SEM_EXP_IMPLAUSIBLE_CUMULATIVE_YEARS',
        this.spanToLocation(intervals[0]?.span),
      );
    }
  }

  /**
   * Heurística: el inicio más temprano de un rango de experiencia no debería preceder al menor año
   * citado en educación (p. ej. empleo «profesional» antes de cualquier año académico declarado).
   */
  private assertExperienceNotBeforeFirstEducationYear(
    edu: AstNode,
    intervals: readonly { start: number; end: number; span?: SourceSpan }[],
  ): void {
    if (intervals.length === 0) {
      return;
    }
    const eduYears = this.extractYearsFromSection(edu);
    if (eduYears.length === 0) {
      return;
    }
    const minEdu = Math.min(...eduYears);
    const minExpStart = Math.min(...intervals.map((i) => i.start));
    if (minExpStart < minEdu) {
      throw new CompilerError(
        `Inconsistencia semántica: experiencia con inicio en ${minExpStart}, anterior al menor año citado en educación (${minEdu}).`,
        CompilerPhase.SEMANTIC,
        'SEM_EXP_YEAR_BEFORE_FIRST_EDUCATION_YEAR',
        this.spanToLocation(intervals.find((i) => i.start === minExpStart)?.span),
      );
    }
  }

  private extractYearsFromSection(section: AstNode): number[] {
    const blob = collectLines(section.children).join(' ');
    const years: number[] = [];
    YEAR_TOKEN.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = YEAR_TOKEN.exec(blob)) !== null) {
      const y = Number(m[0]);
      if (Number.isFinite(y)) {
        years.push(y);
      }
    }
    return years;
  }

  private validateDuplicateCertifications(root: AstNode): void {
    const seen = new Set<string>();
    const walk = (n: AstNode): void => {
      if (n.kind === AstNodeKind.TEXT_LINE && n.value) {
        CERTIFICATION_KEYWORD_PATTERN.lastIndex = 0;
        if (CERTIFICATION_KEYWORD_PATTERN.test(n.value)) {
          const key = normalizeWhitespace(n.value).toLowerCase();
          if (seen.has(key)) {
            throw new CompilerError(
              `Certificación duplicada en el documento: "${n.value.trim()}".`,
              CompilerPhase.SEMANTIC,
              'SEM_DUPLICATE_CERTIFICATION',
              this.spanToLocation(n.span),
            );
          }
          seen.add(key);
        }
      }
      n.children?.forEach(walk);
    };
    walk(root);
  }

  /**
   * Coherencia entre edad declarada y años citados en educación (heurística documental).
   */
  private validateAgeVersusEducation(ast: AstNode): void {
    const datos = findBranch(ast, AstNodeKind.DATOS_PERSONALES);
    const edu = findBranch(ast, AstNodeKind.EDUCACION);
    if (!datos || !edu) {
      return;
    }

    const ageYears = this.extractDeclaredAgeYears(datos);
    const maxEduYear = this.extractMaxEducationYearFromBranch(edu);
    if (ageYears === null || maxEduYear === null) {
      return;
    }

    const currentYear = new Date().getFullYear();
    const birthYear = currentYear - ageYears;
    const ageAtGraduation = maxEduYear - birthYear;

    if (ageAtGraduation < 17 || ageAtGraduation > 85) {
      throw new CompilerError(
        `Inconsistencia semántica: la edad declarada (${ageYears} años) no cuadra con el año académico más reciente (${maxEduYear}).`,
        CompilerPhase.SEMANTIC,
        'SEM_AGE_EDUCATION_INCONSISTENT',
        { line: datos.span?.startLine ?? edu.span?.startLine },
      );
    }
  }

  private extractDeclaredAgeYears(section: AstNode): number | null {
    let found: number | null = null;
    section.children?.forEach((child) => {
      if (found !== null) {
        return;
      }
      if (child.kind !== AstNodeKind.TEXT_LINE || !child.value) {
        return;
      }
      const meta = child.meta as { tokenType?: TokenType } | undefined;
      const mentionsAge =
        meta?.tokenType === TokenType.AGE_DECLARATION ||
        /(?:^|\s)(?:edad|age)\s*:\s*\d{1,3}\b/i.test(child.value);
      if (!mentionsAge) {
        return;
      }
      const match = /(?:edad|age)\s*:\s*(\d{1,3})/i.exec(child.value);
      if (!match?.[1]) {
        return;
      }
      const age = Number(match[1]);
      if (Number.isFinite(age)) {
        found = age;
      }
    });
    return found;
  }

  private extractMaxEducationYearFromBranch(section: AstNode): number | null {
    const lines = collectLines(section.children);
    let max: number | null = null;
    const yearRe = /\b(19|20)\d{2}\b/g;
    for (const line of lines) {
      yearRe.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = yearRe.exec(line)) !== null) {
        const y = Number(m[0]);
        if (Number.isFinite(y) && (max === null || y > max)) {
          max = y;
        }
      }
    }
    return max;
  }

  private registerLanguageSymbols(section: AstNode, entries: Map<string, SymbolEntry>): void {
    section.children?.forEach((child) => {
      if (child.kind !== AstNodeKind.TEXT_LINE || !child.value) {
        return;
      }
      const label = normalizeWhitespace(child.value);
      if (!label) {
        return;
      }
      const key = `lang:${label.toLowerCase()}`;
      entries.set(key, {
        kind: SymbolKind.LANGUAGE,
        key,
        definingNode: child,
      });
    });
  }

  private spanToLocation(span?: SourceSpan): {
    line?: number;
    column?: number;
    offset?: number;
  } {
    if (!span) {
      return {};
    }
    return {
      line: span.startLine,
      column: span.startColumn,
    };
  }
}
