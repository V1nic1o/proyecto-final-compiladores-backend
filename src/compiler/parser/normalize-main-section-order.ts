import { AstNodeKind, type AstNode } from '../interfaces/ast-node.interface';

const CANONICAL_MAIN_ORDER: readonly AstNodeKind[] = [
  AstNodeKind.DATOS_PERSONALES,
  AstNodeKind.EXPERIENCIA,
  AstNodeKind.EDUCACION,
  AstNodeKind.HABILIDADES,
] as const;

const MAIN_KINDS = new Set<AstNodeKind>(CANONICAL_MAIN_ORDER);

/**
 * Reordena las ramas principales del AST al orden canónico interno, independiente del orden
 * en el documento (p. ej. educación antes que experiencia en el PDF). Las secciones no
 * principales conservan su orden relativo y se colocan al final.
 */
export function normalizeCanonicalMainSectionOrder(cv: AstNode): AstNode {
  if (cv.kind !== AstNodeKind.CV || !cv.children?.length) {
    return cv;
  }

  const byKind = new Map<AstNodeKind, AstNode>();
  const tail: AstNode[] = [];

  for (const child of cv.children) {
    if (!child) {
      continue;
    }
    if (MAIN_KINDS.has(child.kind)) {
      byKind.set(child.kind, child);
      continue;
    }
    tail.push(child);
  }

  const head = CANONICAL_MAIN_ORDER.map((k) => byKind.get(k)).filter((n): n is AstNode => Boolean(n));

  return {
    ...cv,
    children: [...head, ...tail],
    meta: cv.meta,
  };
}
