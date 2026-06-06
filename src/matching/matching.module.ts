import { Module } from '@nestjs/common';
import { CandidatesModule } from '../candidates/candidates.module';
import { DatabaseModule } from '../database/database.module';
import { VacanciesModule } from '../vacancies/vacancies.module';
import { MatchingController } from './matching.controller';
import { MatchingRepository } from './matching.repository';
import { MatchingService } from './matching.service';

@Module({
  imports: [DatabaseModule, CandidatesModule, VacanciesModule],
  controllers: [MatchingController],
  providers: [MatchingService, MatchingRepository],
  exports: [MatchingService],
})
export class MatchingModule {}
