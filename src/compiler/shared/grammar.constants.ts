import { TokenType } from '../interfaces/token.interface';

/**
 * Etiquetas reconocidas como título de sección (comparación con clave normalizada).
 */
export const SECTION_SYNONYMS = [
  'experiencia',
  'experiencia laboral',
  'experiencia profesional',
  'trayectoria profesional',
  'trayectoria',
  'historial laboral',
  'experience',
  'work experience',
  'employment',
  'educacion',
  'education',
  'formacion academica',
  'formacion',
  'formacion profesional',
  'estudios',
  'estudios universitarios',
  'estudios realizados',
  'escolaridad',
  'historial academico',
  'antecedentes academicos',
  'capacitacion',
  'preparacion academica',
  'titulos academicos',
  'grado academico',
  'nivel de estudios',
  'academic background',
  'academic history',
  'schooling',
  'cursos',
  'certificaciones',
  'habilidades',
  'habilidades tecnicas',
  'skills',
  'competencias',
  'competencias tecnicas',
  'datos personales',
  'contacto',
  'contact',
  'informacion personal',
  'perfil',
  'profile',
  'summary',
  'resumen',
  'idiomas',
  'languages',
  'lenguajes',
] as const;

/**
 * Palabras clave tecnológicas (orden: cadenas más largas antes que subcadenas).
 */
const SKILL_LEXEMES_ORDERED = [
  'TypeScript',
  'JavaScript',
  'PostgreSQL',
  'MongoDB',
  'Kubernetes',
  'Vue\\.js',
  'Node\\.js',
  'NestJS',
  'Angular',
  'GraphQL',
  'Terraform',
  'REST\\s+APIs',
  'Ansible',
  'Docker',
  'Prisma',
  'Python',
  'Java',
  'React',
  'Redis',
  'Azure',
  'HTML',
  'CSS',
  'SQL',
  'AWS',
  'GCP',
  'Git',
  'Jest',
  'PHP',
  'Ruby',
  'Swift',
  'Kotlin',
  'Linux',
  'Bash',
  'REST',
  'Go',
  'Rust',
  'C\\+\\+',
  'C#',
] as const;

export const EMAIL_PATTERN = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/y;

export const PHONE_PATTERN =
  /\+\d{1,3}[\s.-]?\d{1,3}[\s.-]?\d{4}[\s.-]?\d{4}|(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)?\d{3}[\s.-]?\d{3,4}[\s.-]?\d{2,4}\b/y;

export const DATE_PATTERN =
  /\b(?:\d{4}-\d{2}(?:-\d{2})?|\d{1,2}[-/]\d{1,2}[-/]\d{2,4}|(?:19|20)\d{2}|(?:ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)[a-záéíóúñ]*\.?\s+\d{4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\s+\d{4})\b/iu;

/** Línea tipo "Edad: 28" o "Age: 28" (prioridad sobre fragmentos de fecha sueltos). */
export const AGE_DECLARATION_PATTERN = /\b(?:edad|age)\s*:\s*\d{1,3}\b/iu;

/** Palabra clave de certificación (curso/título formal). */
export const CERTIFICATION_KEYWORD_PATTERN =
  /\b(?:certificación|certificacion|certification|certificado|certificate)\b/iu;

/** Patrones académicos / institución (línea típica de educación). */
export const UNIVERSITY_PATTERN = /\bUniversidad(?:\s+de\s+|\s+)[\p{L}\d\sáéíóúñÁÉÍÓÚÑ]{3,55}\b/u;

export const CAREER_DEGREE_PATTERN =
  /\b(?:Ingeniería|Ingenieria|Licenciatura|Maestría|Maestria|Doctorado|MBA|Técnic[oa]|Bachelor|Master)\b[^\n]{0,75}/iu;

/** Frase tipo "3 años de experiencia". */
export const YEARS_EXPERIENCE_PHRASE_PATTERN =
  /\b\d{1,2}\s*(?:años?|years?)\s+(?:de\s+)?(?:experiencia|experience)\b/iu;

export const NAME_PATTERN = /\b[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)+\b/uy;

export const URL_PATTERN = /\bhttps?:\/\/[^\s]+|\bwww\.[^\s]+/uy;

export const SKILL_TAG_PATTERN = new RegExp(`\\b(?:${SKILL_LEXEMES_ORDERED.join('|')})\\b`, 'uy');

export const LEX_RULE_ORDER: readonly {
  readonly type: TokenType;
  readonly pattern: RegExp;
}[] = [
  { type: TokenType.EMAIL, pattern: EMAIL_PATTERN },
  { type: TokenType.URL, pattern: URL_PATTERN },
  { type: TokenType.PHONE, pattern: PHONE_PATTERN },
  { type: TokenType.AGE_DECLARATION, pattern: AGE_DECLARATION_PATTERN },
  { type: TokenType.DATE, pattern: DATE_PATTERN },
  { type: TokenType.CERTIFICATION_KEYWORD, pattern: CERTIFICATION_KEYWORD_PATTERN },
  { type: TokenType.UNIVERSITY, pattern: UNIVERSITY_PATTERN },
  { type: TokenType.CAREER_DEGREE, pattern: CAREER_DEGREE_PATTERN },
  { type: TokenType.YEARS_EXPERIENCE_PHRASE, pattern: YEARS_EXPERIENCE_PHRASE_PATTERN },
  { type: TokenType.SKILL_TAG, pattern: SKILL_TAG_PATTERN },
  { type: TokenType.NAME, pattern: NAME_PATTERN },
];

export const EXPERIENCE_LABELS = [
  'experiencia',
  'experiencia laboral',
  'experiencia profesional',
  'trayectoria profesional',
  'trayectoria',
  'historial laboral',
  'experience',
  'employment',
  'work experience',
] as const;

export const EDUCATION_LABELS = [
  'educacion',
  'education',
  'formacion',
  'formacion academica',
  'formacion profesional',
  'estudios',
  'estudios universitarios',
  'estudios realizados',
  'escolaridad',
  'historial academico',
  'antecedentes academicos',
  'capacitacion',
  'preparacion academica',
  'titulos academicos',
  'grado academico',
  'nivel de estudios',
  'academic background',
  'academic history',
  'schooling',
  'cursos',
  'certificaciones',
] as const;

export const SKILLS_LABELS = ['habilidades', 'skills', 'competencias'] as const;

export const IDIOMAS_LABELS = ['idiomas', 'languages', 'lenguajes'] as const;

export const CONTACT_LABELS = [
  'datos personales',
  'contacto',
  'contact',
  'informacion personal',
  'perfil',
  'profile',
] as const;

/**
 * Títulos de bloque «resumen / summary» reconocidos por el lexer como SECTION_TITLE.
 * Deben mapearse a `DATOS_PERSONALES` y fusionarse con el preámbulo (véase `coalesceDuplicateMainSections`).
 */
export const SUMMARY_SECTION_LABELS = [
  'resumen',
  'resumen profesional',
  'resumen ejecutivo',
  'resumen laboral',
  'summary',
  'professional summary',
  'executive summary',
  'about me',
  'acerca de mi',
  'acerca de mí',
  'quien soy',
  'quién soy',
] as const;

/** Normaliza una línea candidata a título de sección para comparar con sinónimos. */
export function normalizeSectionKey(line: string): string {
  return line
    .trim()
    .replace(/^#+\s*/, '')
    .replace(/^\d{1,2}[.)]\s*/i, '')
    .replace(/^[ivxlcdm]{1,8}[.)]\s*/i, '')
    .replace(/:+\s*$/, '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ');
}
