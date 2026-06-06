import { Injectable, BadRequestException } from '@nestjs/common';
import type { Vacancy } from '@prisma/client';
import type { CreateVacancyDto } from './dto/create-vacancy.dto';
import type { UpdateVacancyDto } from './dto/update-vacancy.dto';
import { CandidatesRepository } from '../candidates/candidates.repository';
import { VacanciesRepository } from './vacancies.repository';

@Injectable()
export class VacanciesService {
  constructor(
    private readonly vacanciesRepository: VacanciesRepository,
    private readonly candidatesRepository: CandidatesRepository,
  ) {}

  create(dto: CreateVacancyDto): Promise<Vacancy> {
    return this.vacanciesRepository.create(dto);
  }

  findAll(): Promise<Vacancy[]> {
    return this.vacanciesRepository.findAll();
  }

  findOne(id: string): Promise<Vacancy> {
    return this.vacanciesRepository.findByIdOrThrow(id);
  }

  listApplicantSummaries(vacancyId: string) {
    return this.candidatesRepository.findSummariesByVacancyId(vacancyId);
  }

  async update(id: string, dto: UpdateVacancyDto): Promise<Vacancy> {
    await this.vacanciesRepository.findByIdOrThrow(id);
    if (this.isEmptyPatch(dto)) {
      throw new BadRequestException('No hay campos para actualizar.');
    }
    return this.vacanciesRepository.update(id, dto);
  }

  async removeApplicant(vacancyId: string, candidateId: string): Promise<void> {
    await this.vacanciesRepository.findByIdOrThrow(vacancyId);
    await this.vacanciesRepository.removeApplicantFromVacancy(vacancyId, candidateId);
  }

  async remove(id: string): Promise<void> {
    await this.vacanciesRepository.findByIdOrThrow(id);
    await this.vacanciesRepository.delete(id);
  }

  private isEmptyPatch(dto: UpdateVacancyDto): boolean {
    return Object.entries(dto).filter(([, v]) => v !== undefined).length === 0;
  }
}
