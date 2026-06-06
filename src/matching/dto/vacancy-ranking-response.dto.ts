import { ApiProperty } from '@nestjs/swagger';

export class CompatibilityBreakdownDto {
  @ApiProperty({ description: 'Eje habilidades', example: 90 })
  skillScore!: number;

  @ApiProperty({ description: 'Eje experiencia', example: 85 })
  experienceScore!: number;

  @ApiProperty({ description: 'Eje educación', example: 100 })
  educationScore!: number;

  @ApiProperty({
    description: 'Eje idiomas (100 si la vacante no exige idiomas; si exige, proporción cubierta)',
    example: 100,
  })
  languageScore!: number;

  @ApiProperty({ description: 'Puntuación global ponderada (0–100)', example: 87.5 })
  compatibilityScore!: number;

  @ApiProperty({
    description: 'Habilidades requeridas por la vacante que no quedaron cubiertas',
    type: [String],
    example: ['Kubernetes'],
  })
  missingRequiredSkills!: string[];

  @ApiProperty({
    description: 'Idiomas requeridos por la vacante no evidenciados en el CV',
    type: [String],
    example: ['Inglés intermedio'],
  })
  missingRequiredLanguages!: string[];

  @ApiProperty({
    description: 'Indica si cumple el mínimo de años de experiencia de la vacante',
    example: true,
  })
  meetsMinimumYears!: boolean;

  @ApiProperty({
    description: 'Indica si cumple el grado/título requerido (o si la vacante no exige título)',
    example: true,
  })
  degreeRequirementMet!: boolean;

  @ApiProperty({
    description:
      'Clasificación heurística de potencial (Alto / Medio / Bajo) según compatibilidad y requisitos; no usa modelos de IA externos.',
    enum: ['ALTO', 'MEDIO', 'BAJO'],
    example: 'MEDIO',
  })
  potentialTier!: 'ALTO' | 'MEDIO' | 'BAJO';

  @ApiProperty({
    description: 'Breve justificación de la clasificación heurística',
    example: 'encaje moderado; conviene revisar faltantes',
  })
  potentialRationaleEs!: string;
}

export class RankingCandidateSummaryDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  email!: string;

  @ApiProperty({
    enum: ['TEXT', 'JSON', 'XML', 'PDF'],
    description: 'Forma en que se subió el CV en esta postulación a la vacante',
    example: 'JSON',
  })
  cvUploadSource!: 'TEXT' | 'JSON' | 'XML' | 'PDF';
}

export class RankingEntryDto {
  @ApiProperty({ type: RankingCandidateSummaryDto })
  candidate!: RankingCandidateSummaryDto;

  @ApiProperty({ type: CompatibilityBreakdownDto })
  breakdown!: CompatibilityBreakdownDto;
}

export class VacancyRankingResponseDto {
  @ApiProperty()
  vacancyId!: string;

  @ApiProperty()
  vacancyTitle!: string;

  @ApiProperty({ type: [RankingEntryDto] })
  rankings!: RankingEntryDto[];
}
