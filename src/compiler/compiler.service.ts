import { Injectable } from '@nestjs/common';
import type { CompileOptions, CompileResult } from './interfaces/compile-result.interface';
import {
  assertEmailTokensLexicallyValid,
  assertLexicalLineLengthLimits,
  assertLexicallyValidRawInput,
  assertNoMalformedEmailLikeSubstrings,
} from './lexical/lexical-post-validator';
import { LexerService } from './lexer/lexer.service';
import { assertSubstantiveCvContent } from './parser/cv-substance.validator';
import { coalesceDuplicateMainSections } from './parser/coalesce-duplicate-main-sections';
import { normalizeCanonicalMainSectionOrder } from './parser/normalize-main-section-order';
import { assertStrictSectionOrder } from './parser/strict-section-order.validator';
import { ParserService } from './parser/parser.service';
import { SemanticCheckerService } from './semantic/semantic-checker.service';

@Injectable()
export class CompilerService {
  constructor(
    private readonly lexer: LexerService,
    private readonly parser: ParserService,
    private readonly semantic: SemanticCheckerService,
  ) {}

  /**
   * Entrada de texto → Lexer (`Token[]`) → Parser (`AstNode`) → análisis semántico (`SymbolTable`).
   */
  process(content: string, options?: CompileOptions): CompileResult {
    assertLexicallyValidRawInput(content);
    assertLexicalLineLengthLimits(content);
    assertNoMalformedEmailLikeSubstrings(content);
    const tokens = this.lexer.tokenize(content);
    assertEmailTokensLexicallyValid(tokens);
    let ast = this.parser.parse(tokens);
    ast = coalesceDuplicateMainSections(ast);
    ast = normalizeCanonicalMainSectionOrder(ast);
    /** Tras normalizar orden, se valida unicidad y presencia de las cuatro ramas (ver `strict-section-order.validator.ts`). */
    assertStrictSectionOrder(ast);
    if (options?.requireSubstantiveContent) {
      assertSubstantiveCvContent(ast);
    }
    const { symbolTable } = this.semantic.analyze(ast);
    return { ast, symbolTable };
  }
}
