import {
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CandidatesRepository } from '../candidates/candidates.repository';
import { VacanciesRepository } from '../vacancies/vacancies.repository';
import { VacancyRankingResponseDto } from './dto/vacancy-ranking-response.dto';
import { MatchingRepository } from './matching.repository';
import { MatchingService } from './matching.service';

@ApiTags('matching')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.RECRUITER)
@Controller('matching')
export class MatchingController {
  constructor(
    private readonly vacanciesRepository: VacanciesRepository,
    private readonly candidatesRepository: CandidatesRepository,
    private readonly matchingService: MatchingService,
    private readonly matchingRepository: MatchingRepository,
  ) {}

  @Get('vacancy/:vacancyId')
  @ApiOperation({
    summary: 'Ranking de candidatos para una vacante',
    description:
      'Calcula compatibilidad solo entre candidatos que postularon a esta vacante (CV subido en su contexto). Persiste los resultados sustituyendo el ranking anterior de la vacante.',
  })
  @ApiParam({ name: 'vacancyId', format: 'uuid' })
  @ApiOkResponse({
    type: VacancyRankingResponseDto,
    description: 'Ranking ordenado por compatibilidad',
  })
  @ApiNotFoundResponse({ description: 'Vacante no encontrada' })
  async rankByVacancy(
    @Param('vacancyId', ParseUUIDPipe) vacancyId: string,
  ): Promise<VacancyRankingResponseDto> {
    const vacancy = await this.vacanciesRepository.findById(vacancyId);
    if (!vacancy) {
      throw new NotFoundException(`Vacante ${vacancyId} no encontrada`);
    }

    const applicants = await this.candidatesRepository.findApplicantsForMatchingByVacancy(vacancyId);

    const rankingsPayload = applicants.map(({ candidate, cvUploadSource }) => {
      const breakdown = this.matchingService.computeCompatibility(candidate, vacancy);
      return {
        candidate: {
          id: candidate.id,
          name: candidate.name,
          email: candidate.email,
          cvUploadSource,
        },
        breakdown,
      };
    });

    rankingsPayload.sort((a, b) => b.breakdown.compatibilityScore - a.breakdown.compatibilityScore);

    await this.matchingRepository.replaceMatchResultsForVacancy(
      vacancy.id,
      rankingsPayload.map((row) => ({
        candidateId: row.candidate.id,
        vacancyId: vacancy.id,
        compatibilityScore: row.breakdown.compatibilityScore,
        skillScore: row.breakdown.skillScore,
        experienceScore: row.breakdown.experienceScore,
        educationScore: row.breakdown.educationScore,
      })),
    );

    return {
      vacancyId: vacancy.id,
      vacancyTitle: vacancy.title,
      rankings: rankingsPayload,
    };
  }
}
