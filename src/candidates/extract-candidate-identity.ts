import { CompilerPhase } from '../common/errors/compiler-phase.enum';
import type { CompilerErrorPayload } from '../common/errors/compiler-error';

const EMAIL_STRICT = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const EMAIL_SCAN = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

function firstStrictEmail(raw: string): string | null {
  const text = raw.trim();
  if (!text) {
    return null;
  }
  EMAIL_SCAN.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = EMAIL_SCAN.exec(text)) !== null) {
    const candidate = m[0].trim();
    if (EMAIL_STRICT.test(candidate)) {
      return candidate.toLowerCase();
    }
  }
  return null;
}

/** Primera línea con texto “humano” que no sea solo el correo (para nombre provisional). */
function guessDisplayName(raw: string, email: string): string {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const emailLower = email.toLowerCase();
  for (const line of lines) {
    const t = line.trim();
    if (EMAIL_STRICT.test(t) && t.toLowerCase() === emailLower) {
      continue;
    }
    if (line.length > 120) {
      return `${line.slice(0, 117)}…`;
    }
    return line;
  }
  return 'Candidato';
}

export type ExtractedCandidateIdentity = {
  email: string;
  displayName: string;
};

/**
 * Identidad mínima para registrar postulación cuando el compilador falla: primer correo
 * válido en texto crudo (misma familia que validación léxica estricta).
 */
export function extractCandidateIdentityFromRawText(raw: string): ExtractedCandidateIdentity | null {
  const email = firstStrictEmail(raw);
  if (!email) {
    return null;
  }
  return {
    email,
    displayName: guessDisplayName(raw, email),
  };
}

export function compilerPayloadFromMapperFailure(message: string): CompilerErrorPayload {
  return {
    phase: CompilerPhase.SYNTACTIC,
    code: 'AST_MAP_VALIDATION',
    message,
  };
}
