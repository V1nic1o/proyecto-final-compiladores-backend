import { Module } from '@nestjs/common';
import { CandidatesModule } from '../candidates/candidates.module';
import { DatabaseModule } from '../database/database.module';
import { MatchingModule } from '../matching/matching.module';
import { VacanciesModule } from '../vacancies/vacancies.module';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

@Module({
  imports: [DatabaseModule, CandidatesModule, VacanciesModule, MatchingModule],
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
