export enum AstNodeKind {
  CV = 'CV',
  DATOS_PERSONALES = 'DATOS_PERSONALES',
  EDUCACION = 'EDUCACION',
  EXPERIENCIA = 'EXPERIENCIA',
  IDIOMAS = 'IDIOMAS',
  HABILIDADES = 'HABILIDADES',
  SKILL_ITEM = 'SKILL_ITEM',
  TEXT_LINE = 'TEXT_LINE',
  IDENTIFIER = 'IDENTIFIER',
  DATE_RANGE = 'DATE_RANGE',
}

export interface SourceSpan {
  readonly startLine: number;
  readonly startColumn: number;
  readonly endLine: number;
  readonly endColumn: number;
}

export interface AstNode {
  readonly kind: AstNodeKind;
  readonly value?: string;
  readonly span?: SourceSpan;
  readonly children?: readonly AstNode[];
  readonly meta?: Readonly<Record<string, unknown>>;
}
