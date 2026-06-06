import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

export class UploadCvDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Vacante a la que se asocia la postulación (CV aplicado a ese puesto).',
  })
  @IsUUID('4')
  vacancyId!: string;

  @ApiPropertyOptional({
    description:
      'Obsoleto: la estructura de secciones principales ya se valida siempre en el compilador. Se acepta por compatibilidad.',
  })
  @IsOptional()
  @IsBoolean()
  strictSections?: boolean;

  @ApiPropertyOptional({
    description:
      'Si es true, exige contenido sustantivo en experiencia, educación o habilidades (query `requireSubstantive=true`).',
  })
  @IsOptional()
  @IsBoolean()
  requireSubstantiveContent?: boolean;

  @ApiProperty({
    description: 'Contenido completo del CV en texto plano',
    example:
      'María Gómez\nmaria@email.com\n\nExperiencia\nDesarrolladora — ACME — 2020 - Presente\n\nHabilidades\n• Python',
    minLength: 10,
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(10)
  text!: string;
}
