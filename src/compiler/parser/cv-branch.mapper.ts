import { AstNodeKind } from '../interfaces/ast-node.interface';
import {
  CONTACT_LABELS,
  EDUCATION_LABELS,
  EXPERIENCE_LABELS,
  IDIOMAS_LABELS,
  SKILLS_LABELS,
  SUMMARY_SECTION_LABELS,
  normalizeSectionKey,
} from '../shared/grammar.constants';

export type CvBranchKind =
  | AstNodeKind.DATOS_PERSONALES
  | AstNodeKind.EDUCACION
  | AstNodeKind.EXPERIENCIA
  | AstNodeKind.IDIOMAS
  | AstNodeKind.HABILIDADES;

export function normalizeSectionTitle(raw: string): string {
  return normalizeSectionKey(raw);
}

export function mapSectionTitleToBranch(title: string): CvBranchKind | null {
  const n = normalizeSectionKey(title);

  if (matchesAny(SUMMARY_SECTION_LABELS, n)) {
    return AstNodeKind.DATOS_PERSONALES;
  }
  if (matchesAny(CONTACT_LABELS, n)) {
    return AstNodeKind.DATOS_PERSONALES;
  }
  if (matchesAny(EXPERIENCE_LABELS, n)) {
    return AstNodeKind.EXPERIENCIA;
  }
  if (matchesAny(EDUCATION_LABELS, n)) {
    return AstNodeKind.EDUCACION;
  }
  if (matchesAny(IDIOMAS_LABELS, n)) {
    return AstNodeKind.IDIOMAS;
  }
  if (matchesAny(SKILLS_LABELS, n)) {
    return AstNodeKind.HABILIDADES;
  }

  return null;
}

function matchesAny(labels: readonly string[], normalized: string): boolean {
  return labels.some(
    (label) =>
      normalized === label ||
      normalized.startsWith(`${label} `) ||
      normalized.startsWith(`${label}:`),
  );
}
