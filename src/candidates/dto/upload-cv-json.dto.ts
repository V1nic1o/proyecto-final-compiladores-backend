import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsEmail, IsOptional, IsString, IsUUID, ValidateNested } from 'class-validator';
import type { NormalizedCvInput } from '../cv-format/cv-normalized.types';

export class DatosPersonalesJsonDto {
  @ApiPropertyOptional({ example: 'María Gómez López' })
  @IsOptional()
  @IsString()
  nombre?: string;

  @ApiProperty({ example: 'maria@email.com' })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional({ example: '+52 55 1234 5678' })
  @IsOptional()
  @IsString()
  telefono?: string;
}

export class ExperienciaJsonDto {
  @ApiProperty({ example: 'ACME' })
  @IsString()
  empresa!: string;

  @ApiProperty({ example: 'Desarrolladora backend' })
  @IsString()
  rol!: string;

  @ApiPropertyOptional({ example: '2020 - Presente' })
  @IsOptional()
  @IsString()
  periodo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  descripcion?: string;
}

export class EducacionJsonDto {
  @ApiProperty({ example: 'Universidad Nacional' })
  @IsString()
  institucion!: string;

  @ApiProperty({ example: 'Ingeniería en Sistemas' })
  @IsString()
  titulo!: string;

  @ApiPropertyOptional({ example: '2016 - 2020' })
  @IsOptional()
  @IsString()
  periodo?: string;
}

export class UploadCvJsonDto {
  @ApiProperty({ format: 'uuid', description: 'Vacante a la que se asocia la postulación.' })
  @IsUUID('4')
  vacancyId!: string;

  @ApiProperty({ type: DatosPersonalesJsonDto })
  @ValidateNested()
  @Type(() => DatosPersonalesJsonDto)
  datosPersonales!: DatosPersonalesJsonDto;

  @ApiPropertyOptional({ type: [ExperienciaJsonDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ExperienciaJsonDto)
  experiencia?: ExperienciaJsonDto[];

  @ApiPropertyOptional({ type: [EducacionJsonDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EducacionJsonDto)
  educacion?: EducacionJsonDto[];

  @ApiPropertyOptional({ type: [String], example: ['Python', 'Docker'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  habilidades?: string[];

  @ApiPropertyOptional({
    type: [String],
    description: 'Líneas de la sección Idiomas (equivalente a «Idiomas» en CV texto).',
    example: ['Inglés técnico B2', 'Español nativo'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  idiomas?: string[];

  @ApiPropertyOptional({
    description:
      'Obsoleto: la estructura de secciones principales ya se valida siempre. Se acepta por compatibilidad.',
  })
  @IsOptional()
  @IsBoolean()
  strictSections?: boolean;

  @ApiPropertyOptional({
    description: 'Si es true, exige contenido sustantivo en experiencia, educación o habilidades.',
  })
  @IsOptional()
  @IsBoolean()
  requireSubstantiveContent?: boolean;
}

export function uploadCvJsonDtoToNormalized(dto: UploadCvJsonDto): NormalizedCvInput {
  return {
    datosPersonales: {
      nombre: dto.datosPersonales.nombre,
      email: dto.datosPersonales.email,
      telefono: dto.datosPersonales.telefono,
    },
    experiencia: dto.experiencia?.map((e) => ({
      empresa: e.empresa,
      rol: e.rol,
      periodo: e.periodo,
      descripcion: e.descripcion,
    })),
    educacion: dto.educacion?.map((e) => ({
      institucion: e.institucion,
      titulo: e.titulo,
      periodo: e.periodo,
    })),
    habilidades: dto.habilidades,
    idiomas: dto.idiomas,
  };
}
