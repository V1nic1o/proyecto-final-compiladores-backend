export enum TokenType {
  SECTION_TITLE = 'SECTION_TITLE',
  EMAIL = 'EMAIL',
  PHONE = 'PHONE',
  URL = 'URL',
  DATE = 'DATE',
  AGE_DECLARATION = 'AGE_DECLARATION',
  CERTIFICATION_KEYWORD = 'CERTIFICATION_KEYWORD',
  UNIVERSITY = 'UNIVERSITY',
  CAREER_DEGREE = 'CAREER_DEGREE',
  YEARS_EXPERIENCE_PHRASE = 'YEARS_EXPERIENCE_PHRASE',
  NAME = 'NAME',
  SKILL_TAG = 'SKILL_TAG',
  TEXT = 'TEXT',
  NEWLINE = 'NEWLINE',
  BULLET = 'BULLET',
  UNKNOWN = 'UNKNOWN',
}

export interface TokenPosition {
  readonly offset: number;
  readonly line: number;
  readonly column: number;
}

export interface Token {
  readonly type: TokenType;
  readonly lexeme: string;
  readonly start: number;
  readonly end: number;
  readonly line: number;
  readonly column: number;
}
