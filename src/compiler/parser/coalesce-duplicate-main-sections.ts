import { AstNodeKind, type AstNode, type SourceSpan } from '../interfaces/ast-node.interface';

const MAIN_SECTION_KINDS: ReadonlySet<AstNodeKind> = new Set([
  AstNodeKind.DATOS_PERSONALES,
  AstNodeKind.EXPERIENCIA,
  AstNodeKind.EDUCACION,
  AstNodeKind.HABILIDADES,
]);

type MutableAst = AstNode & { children?: AstNode[]; span?: SourceSpan };

function mergeSpan(a?: SourceSpan, b?: SourceSpan): SourceSpan | undefined {
  if (!a) {
    return b;
  }
  if (!b) {
    return a;
  }
  const aStart = a.startLine * 1_000_000 + a.startColumn;
  const bStart = b.startLine * 1_000_000 + b.startColumn;
  const aEnd = a.endLine * 1_000_000 + a.endColumn;
  const bEnd = b.endLine * 1_000_000 + b.endColumn;
  const useAStart = aStart <= bStart;
  const useAEnd = aEnd >= bEnd;
  return {
    startLine: useAStart ? a.startLine : b.startLine,
    startColumn: useAStart ? a.startColumn : b.startColumn,
    endLine: useAEnd ? a.endLine : b.endLine,
    endColumn: useAEnd ? a.endColumn : b.endColumn,
  };
}

/**
 * PDFs y plantillas suelen repetir el título «Datos personales» además del bloque inicial
 * (preámbulo → ya mapeado a DATOS_PERSONALES). Fusiona apariciones extra de la misma rama
 * principal en la primera, conservando el orden del resto de secciones.
 */
export function coalesceDuplicateMainSections(cv: AstNode): AstNode {
  if (cv.kind !== AstNodeKind.CV || !cv.children?.length) {
    return cv;
  }

  const out: AstNode[] = [];
  const headByKind = new Map<AstNodeKind, MutableAst>();

  for (const child of cv.children) {
    if (!child || !MAIN_SECTION_KINDS.has(child.kind)) {
      out.push(child);
      continue;
    }
    const node = child as MutableAst;
    const existing = headByKind.get(node.kind);
    if (!existing) {
      headByKind.set(node.kind, node);
      out.push(node);
      continue;
    }
    existing.children = [...(existing.children ?? []), ...(node.children ?? [])];
    existing.span = mergeSpan(existing.span, node.span) ?? existing.span;
  }

  return {
    ...cv,
    children: out,
    meta: cv.meta,
  };
}
