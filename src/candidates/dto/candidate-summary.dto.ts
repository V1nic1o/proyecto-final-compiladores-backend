import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CandidateSummaryDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  email!: string;

  @ApiPropertyOptional()
  phone!: string | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;

  @ApiProperty({ description: 'Conteos agregados para la UI' })
  counts!: {
    skills: number;
    experiences: number;
    education: number;
  };
}
