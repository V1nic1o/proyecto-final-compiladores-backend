import { BadRequestException } from '@nestjs/common';
import type { ValidationError } from 'class-validator';

const TOP_LEVEL_DTO_KEYS = [
  'vacancyId',
  'datosPersonales',
  'experiencia',
  'educacion',
  'habilidades',
  'idiomas',
  'strictSections',
  'requireSubstantiveContent',
] as const;

function firstNonEmptyString(...vals: unknown[]): string {
  for (const v of vals) {
    if (typeof v === 'string' && v.trim()) {
      return v.trim();
    }
  }
  return '';
}

/** Combina habilidades planas con bloques tipo `skills` (snake o camel). Los idiomas van en {@link idiomaLinesFromNiveles}. */
export function mergeHabilidadesFromRaw(raw: Record<string, unknown>): string[] | undefined {
  const list: string[] = [];
  if (Array.isArray(raw.habilidades)) {
    for (const h of raw.habilidades) {
      const s = String(h).trim();
      if (s) {
        list.push(s);
      }
    }
  }
  const skills = raw.skills;
  if (skills && typeof skills === 'object' && !Array.isArray(skills)) {
    const sk = skills as Record<string, unknown>;
    if (Array.isArray(sk.principales)) {
      list.push(...sk.principales.map((x) => String(x).trim()).filter(Boolean));
    }
    if (Array.isArray(sk.secundarias)) {
      list.push(...sk.secundarias.map((x) => String(x).trim()).filter(Boolean));
    }
  }
  return list.length ? list : undefined;
}

/** Convierte `niveles_idioma` / `nivelesIdioma` en líneas de sección Idiomas reconocibles por el matcher. */
export function idiomaLinesFromNiveles(maybe: unknown): string[] | undefined {
  if (!maybe || typeof maybe !== 'object' || Array.isArray(maybe)) {
    return undefined;
  }
  const out: string[] = [];
  for (const [rawKey, val] of Object.entries(maybe as Record<string, unknown>)) {
    const level = String(val ?? '').trim();
    if (!level) {
      continue;
    }
    const k = rawKey
      .trim()
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/_/g, '');
    let line: string;
    if (k === 'en' || k.includes('ingles') || k.includes('english')) {
      line = `Inglés ${level}`;
    } else if (k === 'es' || k.includes('espanol') || k.includes('castellano')) {
      line = `Español ${level}`;
    } else {
      const pretty = rawKey.replace(/_/g, ' ').trim();
      line = `${pretty}: ${level}`;
    }
    out.push(line);
  }
  return out.length ? out : undefined;
}

function pickKnownRaw(raw: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of TOP_LEVEL_DTO_KEYS) {
    if (k in raw) {
      out[k] = raw[k];
    }
  }
  return out;
}

function alternateSnakePortfolioToPlain(raw: Record<string, unknown>, vacancyId: string): Record<string, unknown> {
  const dp = raw.datos_personales as Record<string, unknown> | undefined;
  if (!dp || typeof dp !== 'object' || Array.isArray(dp)) {
    throw new BadRequestException('Falta el objeto datos_personales.');
  }
  const email = firstNonEmptyString(dp.correo, dp.email);
  if (!email.includes('@')) {
    throw new BadRequestException('En datos_personales se requiere correo o email válido.');
  }
  const nombre = firstNonEmptyString(dp.nombre_completo, dp.nombre) || undefined;
  const telefono = firstNonEmptyString(dp.telefono, dp.telefono_movil) || undefined;
  const rol = firstNonEmptyString(dp.rol_actual);

  const habilidades = mergeHabilidadesFromRaw(raw);

  let experiencia: unknown = raw.experiencia;
  if (!Array.isArray(experiencia) || experiencia.length === 0) {
    if (rol) {
      experiencia = [{ empresa: '—', rol, periodo: undefined }];
    } else {
      experiencia = undefined;
    }
  }

  const out: Record<string, unknown> = {
    vacancyId,
    datosPersonales: { nombre, email, telefono },
  };
  if (habilidades?.length) {
    out.habilidades = habilidades;
  }
  const idiomas = idiomaLinesFromNiveles(raw.niveles_idioma ?? raw.nivelesIdioma);
  if (idiomas?.length) {
    out.idiomas = idiomas;
  }
  if (Array.isArray(experiencia) && experiencia.length > 0) {
    out.experiencia = experiencia;
  }
  if (Array.isArray(raw.educacion) && raw.educacion.length > 0) {
    out.educacion = raw.educacion;
  }
  if (raw.strictSections !== undefined) {
    out.strictSections = raw.strictSections;
  }
  if (raw.requireSubstantiveContent !== undefined) {
    out.requireSubstantiveContent = raw.requireSubstantiveContent;
  }
  return out;
}

/**
 * Convierte cuerpos JSON heterogéneos (camelCase canónico o variante snake_case tipo ficha/portfolio)
 * al shape que valida {@link UploadCvJsonDto}.
 */
export function coerceBodyToUploadCvJsonPlain(raw: Record<string, unknown>): Record<string, unknown> {
  const vacancyId = typeof raw.vacancyId === 'string' ? raw.vacancyId.trim() : '';
  if (!vacancyId) {
    throw new BadRequestException('vacancyId es obligatorio (UUID de la vacante).');
  }

  if (typeof raw.datos_personales === 'object' && raw.datos_personales !== null && !Array.isArray(raw.datos_personales)) {
    return alternateSnakePortfolioToPlain(raw, vacancyId);
  }

  if (raw.datosPersonales && typeof raw.datosPersonales === 'object' && !Array.isArray(raw.datosPersonales)) {
    const d = raw.datosPersonales as Record<string, unknown>;
    const email = firstNonEmptyString(d.email, d.correo);
    if (email.includes('@')) {
      const merged: Record<string, unknown> = { ...raw, vacancyId };
      merged.datosPersonales = {
        nombre: firstNonEmptyString(d.nombre, d.nombre_completo) || undefined,
        email,
        telefono: firstNonEmptyString(d.telefono) || undefined,
      };
      const hab = mergeHabilidadesFromRaw(raw);
      const picked = pickKnownRaw(merged);
      if (hab?.length) {
        picked.habilidades = hab;
      }
      const idFromNiveles = idiomaLinesFromNiveles(raw.niveles_idioma ?? raw.nivelesIdioma);
      if (idFromNiveles?.length) {
        const prev = Array.isArray(picked.idiomas) ? (picked.idiomas as string[]) : [];
        picked.idiomas = [...prev, ...idFromNiveles];
      }
      return picked;
    }
  }

  const hab = mergeHabilidadesFromRaw(raw);
  const picked = pickKnownRaw(raw);
  if (hab?.length) {
    picked.habilidades = hab;
  }
  const idFromNiveles = idiomaLinesFromNiveles(raw.niveles_idioma ?? raw.nivelesIdioma);
  if (idFromNiveles?.length) {
    const prev = Array.isArray(picked.idiomas) ? (picked.idiomas as string[]) : [];
    picked.idiomas = [...prev, ...idFromNiveles];
  }
  return picked;
}

export function flattenUploadCvJsonValidationErrors(errors: ValidationError[], prefix = ''): string[] {
  const out: string[] = [];
  for (const e of errors) {
    const prop = prefix ? `${prefix}.${e.property}` : e.property;
    if (e.constraints) {
      out.push(...Object.values(e.constraints).map((msg) => `${prop}: ${msg}`));
    }
    if (e.children?.length) {
      out.push(...flattenUploadCvJsonValidationErrors(e.children, prop));
    }
  }
  return out;
}
