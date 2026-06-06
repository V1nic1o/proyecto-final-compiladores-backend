import type { AstNode } from './ast-node.interface';

export enum SymbolKind {
  CONTACT = 'CONTACT',
  SKILL = 'SKILL',
  EXPERIENCE = 'EXPERIENCE',
  EDUCATION = 'EDUCATION',
  LANGUAGE = 'LANGUAGE',
  DATE = 'DATE',
  IDENTIFIER = 'IDENTIFIER',
}

export interface SymbolEntry {
  readonly kind: SymbolKind;
  readonly key: string;
  readonly definingNode?: AstNode;
}

export interface SymbolTable {
  readonly entries: ReadonlyMap<string, SymbolEntry>;
}
