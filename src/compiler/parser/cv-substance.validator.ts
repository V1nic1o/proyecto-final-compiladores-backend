import { CompilerError } from '../../common/errors/compiler-error';
import { CompilerPhase } from '../../common/errors/compiler-phase.enum';
import { AstNodeKind, type AstNode } from '../interfaces/ast-node.interface';
import { collectLines, findBranch } from '../ast-mapper.helpers';

const PLACEHOLDER_LINES = new Set(['por definir.', 'sin datos de contacto.', '• por definir']);

function isPlaceholderLine(line: string): boolean {
  const n = line.trim().toLowerCase().replace(/\s+/g, ' ');
  return PLACEHOLDER_LINES.has(n);
}

/**
 * Exige al menos una fuente sustantiva de información profesional (experiencia, educación o habilidades).
 */
export function assertSubstantiveCvContent(ast: AstNode): void {
  if (ast.kind !== AstNodeKind.CV) {
    return;
  }

  const exp = findBranch(ast, AstNodeKind.EXPERIENCIA);
  const edu = findBranch(ast, AstNodeKind.EDUCACION);
  const hab = findBranch(ast, AstNodeKind.HABILIDADES);

  const expLines = collectLines(exp?.children).filter((l) => !isPlaceholderLine(l));
  const eduLines = collectLines(edu?.children).filter((l) => !isPlaceholderLine(l));
  const hasSkills =
    hab?.children?.some((c) => c.kind === AstNodeKind.SKILL_ITEM && Boolean(c.value?.trim())) ??
    false;

  if (expLines.length === 0 && eduLines.length === 0 && !hasSkills) {
    throw new CompilerError(
      'CV incompleto: no hay contenido sustantivo en experiencia, educación ni habilidades.',
      CompilerPhase.SYNTACTIC,
      'SYN_CV_INSUFFICIENT_SUBSTANCE',
      { line: 1, column: 1 },
    );
  }
}
