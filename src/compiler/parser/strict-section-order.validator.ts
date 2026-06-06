import { CompilerError } from '../../common/errors/compiler-error';
import { CompilerPhase } from '../../common/errors/compiler-phase.enum';
import { AstNodeKind, type AstNode } from '../interfaces/ast-node.interface';

/**
 * ## Gramática formal simplificada (documento CV en texto plano, enfoque por secciones)
 *
 * Se modela el documento como secuencia de **bloques** delimitados por títulos de sección reconocidos
 * por el lexer (`SECTION_TITLE`). El parser materializa el AST como hijos ordenados del nodo `CV`.
 *
 * ```ebnf
 * CV              ::= MainSection+ ExtraSection*
 * MainSection     ::= DatosPersonales | Experiencia | Educacion | Habilidades
 * DatosPersonales ::= "Datos personales" | "Contacto" | ...   (* sinónimos → rama DATOS_PERSONALES; preámbulo sin título cuenta como datos *)
 * Experiencia     ::= "Experiencia" | "Work experience" | ...
 * Educacion       ::= "Educación" | "Education" | ...
 * Habilidades     ::= "Habilidades" | "Skills" | ...
 * ExtraSection    ::= "Idiomas" | "Proyectos" | ...         (* no sustituyen a las cuatro principales *)
 *
 * # Restricción sintáctica obligatoria (este módulo)
 *
 * Tras `coalesceDuplicateMainSections` y **`normalizeCanonicalMainSectionOrder`** en
 * `CompilerService`, las cuatro ramas principales aparecen en orden canónico en el AST.
 * Aquí se valida **presencia y unicidad** de cada una. El orden de aparición en el documento
 * fuente ya no importa para el rechazo sintáctico.
 * ```
 *
 * Los códigos `SYN_STRICT_*` se conservan por compatibilidad con clientes y pruebas; los mensajes
 * describen la regla gramatical sin referirse a “modo opcional”.
 *
 * Antes de invocar esta función, `CompilerService` fusiona secciones principales repetidas
 * (`coalesceDuplicateMainSections`) para textos extraídos de PDF con preámbulo + título duplicado.
 */
const REQUIRED_ORDER: readonly AstNodeKind[] = [
  AstNodeKind.DATOS_PERSONALES,
  AstNodeKind.EXPERIENCIA,
  AstNodeKind.EDUCACION,
  AstNodeKind.HABILIDADES,
] as const;

const MAIN_SECTION_KINDS = new Set<AstNodeKind>(REQUIRED_ORDER);

function sectionLabel(kind: AstNodeKind): string {
  switch (kind) {
    case AstNodeKind.DATOS_PERSONALES:
      return 'Datos personales';
    case AstNodeKind.EXPERIENCIA:
      return 'Experiencia';
    case AstNodeKind.EDUCACION:
      return 'Educación';
    case AstNodeKind.HABILIDADES:
      return 'Habilidades';
    default:
      return String(kind);
  }
}

function locationFromNode(node: AstNode | undefined): { line?: number; column?: number } {
  if (!node?.span) {
    return { line: 1, column: 1 };
  }
  return {
    line: node.span.startLine,
    column: node.span.startColumn,
  };
}

/**
 * Validación sintáctica obligatoria del esqueleto del CV: las cuatro secciones principales deben
 * existir, ser únicas y quedar en orden canónico en el AST (tras normalización en `CompilerService`).
 */
export function assertStrictSectionOrder(cv: AstNode): void {
  if (cv.kind !== AstNodeKind.CV || !cv.children?.length) {
    throw new CompilerError(
      'Error sintáctico (CV): no hay secciones reconocibles; no se puede verificar la gramática de secciones principales.',
      CompilerPhase.SYNTACTIC,
      'SYN_STRICT_NO_RECOGNIZABLE_SECTIONS',
      { line: 1, column: 1 },
    );
  }

  const children = cv.children;

  const dupCounts = new Map<AstNodeKind, number>();
  for (const child of children) {
    if (!child || !MAIN_SECTION_KINDS.has(child.kind)) {
      continue;
    }
    dupCounts.set(child.kind, (dupCounts.get(child.kind) ?? 0) + 1);
  }

  for (const kind of REQUIRED_ORDER) {
    const count = dupCounts.get(kind) ?? 0;
    if (count > 1) {
      const offender = children.find((c) => c?.kind === kind);
      throw new CompilerError(
        `Error sintáctico (CV): la sección principal «${sectionLabel(kind)}» viola la regla de unicidad (aparece más de una vez en el documento).`,
        CompilerPhase.SYNTACTIC,
        'SYN_STRICT_DUPLICATE_MAIN_SECTION',
        locationFromNode(offender),
      );
    }
  }

  const firstIndex = new Map<AstNodeKind, number>();
  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    if (!child || firstIndex.has(child.kind)) {
      continue;
    }
    firstIndex.set(child.kind, i);
  }

  for (const req of REQUIRED_ORDER) {
    if (!firstIndex.has(req)) {
      throw new CompilerError(
        `Error sintáctico (CV): falta la sección obligatoria «${sectionLabel(req)}» exigida por la gramática (DATOS_PERSONALES EXPERIENCIA EDUCACION HABILIDADES).`,
        CompilerPhase.SYNTACTIC,
        'SYN_STRICT_MISSING_MAIN_SECTION',
        locationFromNode(children[0]),
      );
    }
  }

  let lastPos = -1;
  for (const req of REQUIRED_ORDER) {
    const pos = firstIndex.get(req)!;
    if (pos <= lastPos) {
      throw new CompilerError(
        'Error sintáctico (CV): el orden de las secciones principales no respeta la producción canónica «Datos personales → Experiencia → Educación → Habilidades» en el AST (revisar normalización).',
        CompilerPhase.SYNTACTIC,
        'SYN_STRICT_WRONG_MAIN_SECTION_ORDER',
        locationFromNode(children[pos]),
      );
    }
    lastPos = pos;
  }
}
