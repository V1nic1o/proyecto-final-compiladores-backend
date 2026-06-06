import { CompilerError } from '../../common/errors/compiler-error';
import { CompilerPhase } from '../../common/errors/compiler-phase.enum';
import type { Token } from '../interfaces/token.interface';
import { TokenType } from '../interfaces/token.interface';

/** Longitud máxima por línea (evita líneas patológicas y ataques de memoria). */
export const LEX_MAX_LINE_LENGTH = 8192;

/** Salvo tab (9), LF (10), CR (13): bloquear otros puntos de código de control ASCII. */
function hasForbiddenControlCharacters(content: string): boolean {
  for (let i = 0; i < content.length; i++) {
    const c = content.charCodeAt(i);
    if (c <= 8 || c === 11 || c === 12 || (c >= 14 && c <= 31)) {
      return true;
    }
  }
  return false;
}

const EMAIL_STRICT = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

/** Coincidencias tipo correo en texto libre (misma familia que el lexer, para validar forma estricta). */
const EMAIL_LIKE_IN_TEXT = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

export function assertLexicallyValidRawInput(content: string): void {
  if (hasForbiddenControlCharacters(content)) {
    throw new CompilerError(
      'Caracteres no permitidos en el texto de entrada (control / binarios).',
      CompilerPhase.LEXICAL,
      'LEX_CONTROL_CHARACTER_FORBIDDEN',
      { line: 1, column: 1 },
    );
  }
}

/**
 * Rechaza líneas demasiado largas (validación léxica demostrable).
 */
export function assertLexicalLineLengthLimits(content: string): void {
  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].length > LEX_MAX_LINE_LENGTH) {
      throw new CompilerError(
        `Línea ${i + 1} supera el máximo permitido (${LEX_MAX_LINE_LENGTH} caracteres).`,
        CompilerPhase.LEXICAL,
        'LEX_LINE_TOO_LONG',
        { line: i + 1, column: 1 },
      );
    }
  }
}

/**
 * Detecta subcadenas que parecen correos en texto libre pero no cumplen formato válido.
 * Complementa la validación de tokens EMAIL del lexer.
 */
export function assertNoMalformedEmailLikeSubstrings(content: string): void {
  const lines = content.split(/\r?\n/);
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    EMAIL_LIKE_IN_TEXT.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = EMAIL_LIKE_IN_TEXT.exec(line)) !== null) {
      const candidate = m[0];
      if (!EMAIL_STRICT.test(candidate)) {
        throw new CompilerError(
          `Correo con formato inválido en texto libre: "${candidate}".`,
          CompilerPhase.LEXICAL,
          'LEX_MALFORMED_EMAIL_IN_TEXT',
          { line: li + 1, column: (m.index ?? 0) + 1 },
        );
      }
    }
  }
}

export function assertEmailTokensLexicallyValid(tokens: readonly Token[]): void {
  for (const t of tokens) {
    if (t.type !== TokenType.EMAIL) {
      continue;
    }
    const lex = t.lexeme.trim();
    if (!EMAIL_STRICT.test(lex)) {
      throw new CompilerError(
        `Correo electrónico con formato inválido (token): "${lex}".`,
        CompilerPhase.LEXICAL,
        'LEX_EMAIL_TOKEN_INVALID',
        {
          line: t.line,
          column: t.column,
          offset: t.start,
        },
      );
    }
  }
}
