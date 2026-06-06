import { Module } from '@nestjs/common';
import { CommonModule } from '../common/common.module';
import { CompilerModule } from '../compiler/compiler.module';
import { DatabaseModule } from '../database/database.module';
import { CandidatesController } from './candidates.controller';
import { CandidatesRepository } from './candidates.repository';
import { CandidatesService } from './candidates.service';

@Module({
  imports: [DatabaseModule, CompilerModule, CommonModule],
  controllers: [CandidatesController],
  providers: [CandidatesService, CandidatesRepository],
  exports: [CandidatesRepository],
})
export class CandidatesModule {}
