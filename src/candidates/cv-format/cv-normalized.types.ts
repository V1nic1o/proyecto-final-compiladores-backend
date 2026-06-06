/** Forma intermedia común para JSON y XML antes de convertir a texto plano del compilador. */
export interface NormalizedCvPersonal {
  readonly nombre?: string;
  readonly email?: string;
  readonly telefono?: string;
}

export interface NormalizedCvExperienceRow {
  readonly empresa: string;
  readonly rol: string;
  readonly periodo?: string;
  readonly descripcion?: string;
}

export interface NormalizedCvEducationRow {
  readonly institucion: string;
  readonly titulo: string;
  readonly periodo?: string;
}

export interface NormalizedCvInput {
  readonly datosPersonales?: NormalizedCvPersonal;
  readonly experiencia?: NormalizedCvExperienceRow[];
  readonly educacion?: NormalizedCvEducationRow[];
  readonly habilidades?: string[];
  /** Líneas de la sección «Idiomas» del CV en texto (p. ej. desde JSON `niveles_idioma`). */
  readonly idiomas?: string[];
}
