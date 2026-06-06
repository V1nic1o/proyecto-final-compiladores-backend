import { Controller, Get, Param, ParseUUIDPipe, Query, StreamableFile, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { ReportsService } from './reports.service';

@ApiTags('reports')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.RECRUITER)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('vacancy/:vacancyId/full-compliance-applicants/pdf')
  @ApiOperation({
    summary: 'PDF — postulantes con cumplimiento integral de requisitos',
    description:
      'Listado en blanco y negro de quienes postularon a la vacante y cumplen el 100 % de requisitos explícitos (skills, idiomas, años, título, sin conflicto de incompatibles).',
  })
  @ApiParam({ name: 'vacancyId', format: 'uuid' })
  @ApiProduces('application/pdf')
  @ApiOkResponse({ description: 'Archivo PDF' })
  async vacancyFullComplianceApplicantsPdf(
    @Param('vacancyId', ParseUUIDPipe) vacancyId: string,
  ): Promise<StreamableFile> {
    const { buffer, filename } =
      await this.reportsService.buildVacancyFullComplianceApplicantsPdf(vacancyId);
    return new StreamableFile(buffer, {
      type: 'application/pdf',
      disposition: `attachment; filename="${filename}"`,
    });
  }

  @Get('candidate/:candidateId/pdf')
  @ApiOperation({
    summary: 'Exportar informe PDF del candidato',
    description:
      'Incluye datos del candidato, último análisis persistido y, si se envía vacancyId de una postulación real, la compatibilidad y clasificación heurística.',
  })
  @ApiQuery({ name: 'vacancyId', required: false, format: 'uuid' })
  @ApiProduces('application/pdf')
  @ApiOkResponse({ description: 'Archivo PDF' })
  async candidatePdf(
    @Param('candidateId', ParseUUIDPipe) candidateId: string,
    @Query('vacancyId') vacancyId?: string,
  ): Promise<StreamableFile> {
    const { buffer, filename } = await this.reportsService.buildCandidateVacancyPdf(candidateId, vacancyId);
    return new StreamableFile(buffer, {
      type: 'application/pdf',
      disposition: `attachment; filename="${filename}"`,
    });
  }
}
