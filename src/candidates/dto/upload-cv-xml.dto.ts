import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

export class UploadCvXmlDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Vacante a la que se asocia la postulación.',
  })
  @IsUUID('4')
  vacancyId!: string;

  @ApiProperty({
    description:
      'Documento XML: raíz &lt;cv&gt; canónica o variantes como &lt;curriculum_vitae&gt; con &lt;encabezado&gt; (nombre, contacto con correo, especialidad), &lt;competencias&gt;/&lt;tecnologia&gt;, &lt;idiomas&gt;, etc.',
    example:
      '<cv><datosPersonales email="a@b.com" nombre="Ana"/><experiencia><item empresa="X" rol="Dev"/></experiencia></cv>',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(10)
  xml!: string;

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
