import type { AstNode } from './ast-node.interface';
import type { SymbolTable } from './symbol-table.interface';

/** Opciones del pipeline de compilación (retrocompatibles: todo opcional). */
export interface CompileOptions {
  /**
   * Reservado por compatibilidad con clientes antiguos. La validación de las cuatro secciones
   * principales (presencia y unicidad) y el **orden canónico en el AST** siempre se aplican vía
   * `normalizeCanonicalMainSectionOrder` + `assertStrictSectionOrder`.
   */
  readonly strictSections?: boolean;
  /**
   * Si es true, el CV debe tener al menos contenido sustantivo (experiencia, educación o habilidades).
   */
  readonly requireSubstantiveContent?: boolean;
}

export interface CompileResult {
  readonly ast: AstNode;
  readonly symbolTable: SymbolTable;
}
