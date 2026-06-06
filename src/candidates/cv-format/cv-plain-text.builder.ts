import { normalizeWhitespace } from '../../compiler/ast-mapper.helpers';
import type { NormalizedCvInput } from './cv-normalized.types';

/**
 * Genera el mismo tipo de texto que un CV manual, con títulos de sección reconocidos por el lexer.
 * Si una sección viene vacía se inserta una línea placeholder para que el AST conserve la rama
 * (necesario para la validación sintáctica obligatoria de las cuatro secciones principales).
 */
export function buildNormalizedCvPlainText(input: NormalizedCvInput): string {
  const lines: string[] = [];

  lines.push('Datos personales');
  const dp = input.datosPersonales;
  if (dp?.nombre) {
    lines.push(normalizeWhitespace(dp.nombre));
  }
  if (dp?.email) {
    lines.push(normalizeWhitespace(dp.email));
  }
  if (dp?.telefono) {
    lines.push(normalizeWhitespace(dp.telefono));
  }
  if (lines.length === 1) {
    lines.push('Sin datos de contacto.');
  }

  lines.push('');
  lines.push('Experiencia');
  const exps = input.experiencia ?? [];
  if (exps.length === 0) {
    lines.push('Por definir.');
  } else {
    for (const exp of exps) {
      const header = [exp.rol, exp.empresa, exp.periodo].filter(Boolean).join(' — ');
      if (header) {
        lines.push(normalizeWhitespace(header));
      }
      if (exp.descripcion) {
        lines.push(normalizeWhitespace(exp.descripcion));
      }
    }
  }

  lines.push('');
  lines.push('Educación');
  const eds = input.educacion ?? [];
  if (eds.length === 0) {
    lines.push('Por definir.');
  } else {
    for (const ed of eds) {
      const line = [ed.titulo, ed.institucion, ed.periodo].filter(Boolean).join(' — ');
      if (line) {
        lines.push(normalizeWhitespace(line));
      }
    }
  }

  lines.push('');
  lines.push('Habilidades');
  const skills = input.habilidades ?? [];
  if (skills.length === 0) {
    lines.push('• Por definir');
  } else {
    for (const h of skills) {
      const t = normalizeWhitespace(h);
      if (t) {
        lines.push(`• ${t}`);
      }
    }
  }

  const langs = input.idiomas ?? [];
  if (langs.length > 0) {
    lines.push('');
    lines.push('Idiomas');
    for (const ln of langs) {
      const t = normalizeWhitespace(ln);
      if (t) {
        lines.push(t);
      }
    }
  }

  return lines.join('\n');
}
