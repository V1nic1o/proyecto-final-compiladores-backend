import { Injectable } from '@nestjs/common';
import { CompilerError } from '../../common/errors/compiler-error';
import { CompilerPhase } from '../../common/errors/compiler-phase.enum';
import type { Token } from '../interfaces/token.interface';
import { TokenType } from '../interfaces/token.interface';
import { LEX_RULE_ORDER, SECTION_SYNONYMS, normalizeSectionKey } from '../shared/grammar.constants';

@Injectable()
export class LexerService {
  tokenize(content: string): Token[] {
    try {
      return this.safeTokenize(content);
    } catch (cause) {
      if (CompilerError.isCompilerError(cause)) {
        throw cause;
      }
      throw new CompilerError(
        'Fallo interno durante el análisis léxico.',
        CompilerPhase.LEXICAL,
        'LEX_INTERNAL_LEXER_FAILURE',
        { cause },
      );
    }
  }

  private safeTokenize(content: string): Token[] {
    const tokens: Token[] = [];
    const lines = content.split(/\r?\n/);
    let offset = 0;

    for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
      const rawLine = lines[lineIndex];
      const lineNo = lineIndex + 1;
      const lineStartOffset = offset;

      if (lineIndex > 0) {
        tokens.push(this.makeToken(TokenType.NEWLINE, '\n', lineStartOffset - 1, lineNo - 1, 1));
      }

      offset += rawLine.length;
      if (lineIndex < lines.length - 1) {
        offset += 1;
      }

      const trimmed = rawLine.trim();
      if (!trimmed) {
        continue;
      }

      const indent = rawLine.length - rawLine.trimStart().length;

      if (this.isSectionTitleLine(trimmed)) {
        tokens.push(
          this.makeToken(
            TokenType.SECTION_TITLE,
            trimmed.replace(/:+\s*$/, ''),
            lineStartOffset + indent,
            lineNo,
            indent + 1,
          ),
        );
        continue;
      }

      if (/^\s*[•\-–—*]\s+/.test(rawLine)) {
        const bulletBody = trimmed.replace(/^[•\-–—*]\s+/, '');
        const bodyStart = rawLine.indexOf(bulletBody);
        tokens.push(
          ...this.tokenizeInline(
            bulletBody,
            lineNo,
            lineStartOffset + (bodyStart >= 0 ? bodyStart : indent + 2),
          ),
        );
        continue;
      }

      tokens.push(...this.tokenizeInline(rawLine, lineNo, lineStartOffset));
    }

    return tokens;
  }

  private isSectionTitleLine(trimmed: string): boolean {
    const n = normalizeSectionKey(trimmed);
    if (n.length > 120) {
      return false;
    }
    return SECTION_SYNONYMS.some(
      (syn) => n === syn || n.startsWith(`${syn} `) || n.startsWith(`${syn}:`),
    );
  }

  /**
   * Tokeniza una línea ignorando espacios (no genera tokens de espacio).
   * `lineNo` limita la prioridad heurística de NAME a las primeras líneas del CV.
   */
  private tokenizeInline(line: string, lineNo: number, lineBaseOffset: number): Token[] {
    const out: Token[] = [];
    let cursor = 0;

    while (cursor < line.length) {
      while (cursor < line.length && /\s/.test(line[cursor])) {
        cursor++;
      }

      if (cursor >= line.length) {
        break;
      }

      const matched = this.tryMatchLexRule(line, cursor, lineNo, lineBaseOffset);
      if (matched) {
        out.push(matched.token);
        cursor += matched.lexeme.length;
        continue;
      }

      const wordStart = cursor;
      while (cursor < line.length && !/\s/.test(line[cursor])) {
        cursor++;
      }
      if (wordStart === cursor) {
        cursor++;
        continue;
      }

      const lexeme = line.slice(wordStart, cursor);
      out.push(
        this.makeToken(TokenType.TEXT, lexeme, lineBaseOffset + wordStart, lineNo, wordStart + 1),
      );
    }

    return out;
  }

  private tryMatchLexRule(
    line: string,
    cursor: number,
    lineNo: number,
    lineBaseOffset: number,
  ): { token: Token; lexeme: string } | undefined {
    const orderedRules = this.rulesForLine(lineNo);

    for (const rule of orderedRules) {
      rule.pattern.lastIndex = cursor;
      const m = rule.pattern.exec(line);
      if (m && m.index === cursor && m[0].length > 0) {
        return {
          lexeme: m[0],
          token: this.makeToken(rule.type, m[0], lineBaseOffset + cursor, lineNo, cursor + 1),
        };
      }
    }

    return undefined;
  }

  /** En las primeras líneas, reconocer NAME antes que SKILL_TAG (ej. nombre completo). */
  private rulesForLine(lineNo: number): readonly { type: TokenType; pattern: RegExp }[] {
    if (lineNo > 3) {
      return LEX_RULE_ORDER;
    }
    const nameRule = LEX_RULE_ORDER.find((r) => r.type === TokenType.NAME);
    const skillRule = LEX_RULE_ORDER.find((r) => r.type === TokenType.SKILL_TAG);
    const rest = LEX_RULE_ORDER.filter(
      (r) => r.type !== TokenType.NAME && r.type !== TokenType.SKILL_TAG,
    );
    if (!nameRule || !skillRule) {
      return LEX_RULE_ORDER;
    }
    return [...rest, nameRule, skillRule];
  }

  private makeToken(
    type: TokenType,
    lexeme: string,
    start: number,
    line: number,
    column: number,
  ): Token {
    return {
      type,
      lexeme,
      start,
      end: start + lexeme.length,
      line,
      column,
    };
  }
}
