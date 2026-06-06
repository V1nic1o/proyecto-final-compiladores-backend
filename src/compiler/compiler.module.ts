import { Module } from '@nestjs/common';
import { AstMapperService } from './ast-mapper.service';
import { CompilerService } from './compiler.service';
import { LexerService } from './lexer/lexer.service';
import { ParserService } from './parser/parser.service';
import { SemanticCheckerService } from './semantic/semantic-checker.service';

@Module({
  providers: [
    CompilerService,
    AstMapperService,
    LexerService,
    ParserService,
    SemanticCheckerService,
  ],
  exports: [CompilerService, AstMapperService],
})
export class CompilerModule {}
