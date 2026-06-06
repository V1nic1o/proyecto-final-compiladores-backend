import { Module } from '@nestjs/common';
import { CandidatesModule } from '../candidates/candidates.module';
import { DatabaseModule } from '../database/database.module';
import { VacanciesController } from './vacancies.controller';
import { VacanciesRepository } from './vacancies.repository';
import { VacanciesService } from './vacancies.service';

@Module({
  imports: [DatabaseModule, CandidatesModule],
  controllers: [VacanciesController],
  providers: [VacanciesService, VacanciesRepository],
  exports: [VacanciesRepository],
})
export class VacanciesModule {}
