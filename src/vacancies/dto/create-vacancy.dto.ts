import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsInt, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';

export class CreateVacancyDto {
  @ApiProperty({ example: 'Senior Java Developer' })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title!: string;

  @ApiProperty({ example: 'Liderar el equipo backend...' })
  @IsString()
  @MinLength(10)
  description!: string;

  @ApiProperty({ type: [String], example: ['Java', 'Spring', 'PostgreSQL'] })
  @IsArray()
  @IsString({ each: true })
  requiredSkills!: string[];

  @ApiPropertyOptional({
    type: [String],
    description: 'Ej.: Inglés intermedio, English B2',
    example: ['Inglés intermedio'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  requiredLanguages?: string[];

  @ApiPropertyOptional({
    type: [String],
    description:
      'Habilidades declaradas por el candidato que contradicen este perfil (penalización en ranking).',
    example: ['COBOL'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  incompatibleSkills?: string[];

  @ApiProperty({ example: 5, minimum: 0 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minYearsExperience!: number;

  @ApiPropertyOptional({ example: 'Licenciatura en Informática' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  requiredDegree?: string;
}
