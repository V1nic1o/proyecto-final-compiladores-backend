import { BadRequestException } from '@nestjs/common';
import { XMLParser } from 'fast-xml-parser';
import type {
  NormalizedCvEducationRow,
  NormalizedCvExperienceRow,
  NormalizedCvInput,
  NormalizedCvPersonal,
} from './cv-normalized.types';

function asArray<T>(value: T | T[] | undefined | null): T[] {
  if (value === undefined || value === null) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
}

function textOf(value: unknown): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value).trim() || undefined;
  }
  if (typeof value === 'object' && '#text' in value) {
    const t = (value as { '#text'?: unknown })['#text'];
    return typeof t === 'string' || typeof t === 'number'
      ? String(t).trim() || undefined
      : undefined;
  }
  return undefined;
}

function pickAttr(obj: Record<string, unknown>, ...keys: string[]): string | undefined {
  for (const k of keys) {
    const prefixed = obj[`@_${k}`];
    const plain = obj[k];
    const v = prefixed ?? plain;
    if (typeof v === 'string' || typeof v === 'number') {
      const s = String(v).trim();
      if (s) {
        return s;
      }
    }
  }
  return undefined;
}

/** Desenvuelve `<cv>`, `<curriculum_vitae>` u otro envoltorio único hasta el objeto de secciones. */
function unwrapCvPayload(doc: Record<string, unknown>): Record<string, unknown> {
  const preferred = [
    'cv',
    'CV',
    'curriculum_vitae',
    'curriculumVitae',
    'CurriculumVitae',
    'CURRICULUM_VITAE',
  ];
  for (const k of preferred) {
    const v = doc[k];
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      return v as Record<string, unknown>;
    }
  }
  const keys = Object.keys(doc).filter((k) => !k.startsWith('?'));
  if (keys.length === 1) {
    const v = doc[keys[0]!];
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      return v as Record<string, unknown>;
    }
  }
  return doc;
}

function emailFromDatosBlock(d: Record<string, unknown>): string | undefined {
  const fromAttr = pickAttr(d, 'email', 'correo');
  if (fromAttr?.includes('@')) {
    return fromAttr;
  }
  const fromEmailTag = textOf(d['email']) ?? textOf(d['correo']);
  if (fromEmailTag?.includes('@')) {
    return fromEmailTag;
  }
  const contacto = textOf(d['contacto']) ?? textOf(d['Contacto']);
  if (contacto?.includes('@')) {
    return contacto;
  }
  return undefined;
}

function parseIdiomasFromRoot(r: Record<string, unknown>): string[] | undefined {
  const raw = r['idiomas'] ?? r['Idiomas'];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const b = raw as Record<string, unknown>;
  const lines: string[] = [];
  const ing =
    textOf(b['ingles_tecnico']) ??
    textOf(b['inglesTecnico']) ??
    textOf(b['ingles']) ??
    textOf(b['English']) ??
    textOf(b['english']);
  if (ing) {
    lines.push(`Inglés ${ing}`);
  }
  const esVal =
    textOf(b['lengua_materna']) ??
    textOf(b['lenguaMaterna']) ??
    textOf(b['espanol']) ??
    textOf(b['español']);
  if (esVal) {
    const norm = esVal.trim();
    lines.push(/^español\b/i.test(norm) ? norm : `Español ${norm}`);
  }
  return lines.length ? lines : undefined;
}

/**
 * Interpreta XML flexible (`<cv>...</cv>`, `<curriculum_vitae>...</curriculum_vitae>`, etc.)
 * y lo lleva a {@link NormalizedCvInput}.
 */
export function normalizedCvFromXml(xml: string): NormalizedCvInput {
  const trimmed = xml?.trim();
  if (!trimmed) {
    throw new BadRequestException({
      message: 'El cuerpo XML está vacío.',
      reason: 'CV_XML_EMPTY',
    });
  }

  let doc: unknown;
  try {
    const parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
      trimValues: true,
    });
    doc = parser.parse(trimmed);
  } catch {
    throw new BadRequestException({
      message: 'No se pudo analizar el XML.',
      reason: 'CV_XML_PARSE',
    });
  }

  const docObj = doc as Record<string, unknown>;
  const r = unwrapCvPayload(docObj);

  if (!r || typeof r !== 'object') {
    throw new BadRequestException({
      message: 'Raíz XML inválida: se esperaba un elemento envoltorio (p. ej. &lt;cv&gt; o &lt;curriculum_vitae&gt;).',
      reason: 'CV_XML_ROOT',
    });
  }

  const datosRaw =
    r['datosPersonales'] ??
    r['datos_personales'] ??
    r['personal'] ??
    r['encabezado'] ??
    r['Encabezado'];

  let datosPersonales: NormalizedCvPersonal | undefined;
  if (datosRaw && typeof datosRaw === 'object') {
    const d = datosRaw as Record<string, unknown>;
    datosPersonales = {
      nombre: pickAttr(d, 'nombre', 'name'),
      email: emailFromDatosBlock(d),
      telefono: pickAttr(d, 'telefono', 'phone', 'tel'),
    };
    const nombreFallback = textOf(d['nombre']) ?? textOf(d['name']);
    datosPersonales = {
      nombre: datosPersonales.nombre ?? nombreFallback,
      email: datosPersonales.email,
      telefono: datosPersonales.telefono ?? pickAttr(d, 'telefono'),
    };
  }

  let experienciaRows = parseExperienceBlock(
    r['experiencia'] ?? r['experience'] ?? r['Experiencia'],
  );
  const educacionRows = parseEducationBlock(r['educacion'] ?? r['education'] ?? r['Educación']);
  const habilidades = parseSkillsBlock(r['habilidades'] ?? r['skills'] ?? r['competencias']);
  const idiomas = parseIdiomasFromRoot(r);

  if (experienciaRows.length === 0 && datosRaw && typeof datosRaw === 'object') {
    const d = datosRaw as Record<string, unknown>;
    const rol =
      textOf(d['especialidad']) ??
      textOf(d['Especialidad']) ??
      textOf(d['titulo_profesional']) ??
      textOf(d['puesto']);
    if (rol) {
      const resumen = textOf(r['resumen_ejecutivo']) ?? textOf(r['resumenEjecutivo']);
      experienciaRows = [{ empresa: '—', rol, periodo: undefined, descripcion: resumen }];
    }
  }

  return {
    datosPersonales,
    experiencia: experienciaRows.length ? experienciaRows : undefined,
    educacion: educacionRows.length ? educacionRows : undefined,
    habilidades: habilidades.length ? habilidades : undefined,
    idiomas,
  };
}

function parseExperienceBlock(block: unknown): NormalizedCvExperienceRow[] {
  if (!block || typeof block !== 'object') {
    return [];
  }
  const b = block as Record<string, unknown>;
  const items = asArray(b['item'] ?? b['experiencia'] ?? b['row']);

  const out: NormalizedCvExperienceRow[] = [];
  for (const raw of items) {
    if (!raw || typeof raw !== 'object') {
      continue;
    }
    const it = raw as Record<string, unknown>;
    const empresa =
      pickAttr(it, 'empresa', 'company', 'employer') ?? textOf(it['empresa']) ?? 'Sin empresa';
    const rol = pickAttr(it, 'rol', 'role', 'puesto', 'title') ?? textOf(it['rol']) ?? 'Sin rol';
    const periodo = pickAttr(it, 'periodo', 'period', 'dates');
    const descripcion = pickAttr(it, 'descripcion', 'description');
    out.push({ empresa, rol, periodo, descripcion });
  }
  return out;
}

function parseEducationBlock(block: unknown): NormalizedCvEducationRow[] {
  if (!block || typeof block !== 'object') {
    return [];
  }
  const b = block as Record<string, unknown>;
  const items = asArray(b['item'] ?? b['carrera'] ?? b['row']);

  const out: NormalizedCvEducationRow[] = [];
  for (const raw of items) {
    if (!raw || typeof raw !== 'object') {
      continue;
    }
    const it = raw as Record<string, unknown>;
    const institucion =
      pickAttr(it, 'institucion', 'institution', 'universidad', 'school') ??
      textOf(it['institucion']) ??
      'Sin institución';
    const titulo =
      pickAttr(it, 'titulo', 'degree', 'carrera') ?? textOf(it['titulo']) ?? 'Sin título';
    const periodo = pickAttr(it, 'periodo', 'period');
    out.push({ institucion, titulo, periodo });
  }
  return out;
}

function parseSkillsBlock(block: unknown): string[] {
  if (!block) {
    return [];
  }
  if (typeof block === 'string') {
    return block
      .split(/[,;]/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (typeof block !== 'object') {
    return [];
  }
  const b = block as Record<string, unknown>;
  const keyGroups = [
    ['skill', 'habilidad', 'item'],
    ['tecnologia', 'Tecnologia', 'competencia', 'Competencia'],
  ] as const;
  const out: string[] = [];
  const seen = new Set<string>();
  for (const keys of keyGroups) {
    for (const key of keys) {
      for (const s of asArray(b[key])) {
        const t =
          typeof s === 'string' || typeof s === 'number'
            ? String(s).trim()
            : (pickAttr(s as Record<string, unknown>, 'name', 'nombre') ?? textOf(s));
        if (t) {
          const k = t.toLowerCase();
          if (!seen.has(k)) {
            seen.add(k);
            out.push(t);
          }
        }
      }
    }
  }
  return out;
}
