import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Vacancy } from '@prisma/client';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CreateVacancyDto } from './dto/create-vacancy.dto';
import { UpdateVacancyDto } from './dto/update-vacancy.dto';
import { CandidateSummaryDto } from '../candidates/dto/candidate-summary.dto';
import { VacanciesService } from './vacancies.service';

@ApiTags('vacancies')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.RECRUITER)
@Controller('vacancies')
export class VacanciesController {
  constructor(private readonly vacanciesService: VacanciesService) {}

  @Post()
  @ApiOperation({ summary: 'Crear vacante con requisitos técnicos' })
  @ApiCreatedResponse({ description: 'Vacante creada' })
  create(@Body() dto: CreateVacancyDto): Promise<Vacancy> {
    return this.vacanciesService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Listar vacantes' })
  @ApiOkResponse({ description: 'Lista de vacantes' })
  findAll(): Promise<Vacancy[]> {
    return this.vacanciesService.findAll();
  }

  @Get(':id/applicants')
  @ApiOperation({
    summary: 'Listar postulantes de la vacante',
    description: 'Resumen de candidatos que aplicaron a esta vacante (mismo criterio que GET /candidates?vacancyId=).',
  })
  @ApiOkResponse({ type: [CandidateSummaryDto] })
  listApplicants(@Param('id', ParseUUIDPipe) id: string): Promise<CandidateSummaryDto[]> {
    return this.vacanciesService.listApplicantSummaries(id);
  }

  @Delete(':id/applicants/:candidateId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Eliminar postulante de la vacante',
    description:
      'Quita la postulación y resultados de matching asociados. Si el candidato no tiene más postulaciones, se elimina el registro del candidato y sus datos (CV, análisis, etc.).',
  })
  @ApiNoContentResponse({ description: 'Postulación eliminada' })
  async removeApplicant(
    @Param('id', ParseUUIDPipe) vacancyId: string,
    @Param('candidateId', ParseUUIDPipe) candidateId: string,
  ): Promise<void> {
    await this.vacanciesService.removeApplicant(vacancyId, candidateId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener vacante por ID' })
  @ApiOkResponse({ description: 'Vacante encontrada' })
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<Vacancy> {
    return this.vacanciesService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualizar vacante' })
  @ApiOkResponse({ description: 'Vacante actualizada' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateVacancyDto): Promise<Vacancy> {
    return this.vacanciesService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Eliminar vacante' })
  @ApiNoContentResponse({ description: 'Eliminada' })
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.vacanciesService.remove(id);
  }
}
