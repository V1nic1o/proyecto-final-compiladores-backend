import { Injectable } from '@nestjs/common';
import { CompilerError } from '../../common/errors/compiler-error';
import { CompilerPhase } from '../../common/errors/compiler-phase.enum';
import { AstNodeKind, type AstNode, type SourceSpan } from '../interfaces/ast-node.interface';
import type { Token } from '../interfaces/token.interface';
import { TokenType } from '../interfaces/token.interface';
import { mapSectionTitleToBranch } from './cv-branch.mapper';
import { assertTokensValidForBranch } from './section-syntax.validator';

/**
 * ## Gramática sintáctica (convención por secciones)
 *
 * ### Producción informal alineada con el AST
 *
 * Ver **gramática EBNF documentada** en `strict-section-order.validator.ts` (cuatro secciones
 * principales obligatorias y orden canónico, validadas siempre tras el parse en `CompilerService`).
 *
 * ### Implementación (sin reemplazar este enfoque)
 *
 * 1. El lexer etiqueta líneas que coinciden con títulos conocidos como `SECTION_TITLE` (sinónimos en `grammar.constants`).
 * 2. El parser recorre la secuencia de tokens **sin** `NEWLINE`, agrupando todo lo que sigue a un `SECTION_TITLE`
 *    hasta el siguiente título en el **segmento** de esa sección.
 * 3. El preámbulo antes del primer título se trata como `__preamble__` y se mapea a la rama `DATOS_PERSONALES`.
 * 4. Cada título se normaliza y se mapea a un `AstNodeKind` de rama (`cv-branch.mapper`). Si el título no reconoce
 *    ninguna rama → error sintáctico.
 * 5. Las secciones principales vacías (solo título, sin líneas de contenido) siguen generando el nodo de rama, para
 *    no fallar la gramática cuando el PDF separa el encabezado del cuerpo.
 * 6. Dentro de cada segmento, cada token se proyecta a un nodo hoja del AST (`TEXT_LINE`, `IDENTIFIER` si email,
 *    `SKILL_ITEM` si coincide la lista de tecnologías).
 *
 * Validaciones adicionales de **estructura por rama** están en `section-syntax.validator.ts`.
 */
@Injectable()
export class ParserService {
  parse(tokens: Token[]): AstNode {
    const filtered = tokens.filter((t) => t.type !== TokenType.NEWLINE);

    if (filtered.length === 0) {
      throw new CompilerError(
        'Entrada vacía o solo espacios: no hay tokens sintácticamente útiles.',
        CompilerPhase.SYNTACTIC,
        'SYN_EMPTY_INPUT',
        { line: 1, column: 1 },
      );
    }

    const branches: AstNode[] = [];
    let bucket: Token[] = [];
    let sectionTitle = '__preamble__';

    const flush = (): void => {
      const node = this.buildBranchOrSkip(sectionTitle, bucket);
      if (node) {
        branches.push(node);
      }
      bucket = [];
    };

    for (const t of filtered) {
      if (t.type === TokenType.SECTION_TITLE) {
        flush();
        sectionTitle = t.lexeme.trim();
      } else {
        bucket.push(t);
      }
    }
    flush();

    if (branches.length === 0) {
      throw new CompilerError(
        'No se pudo construir el AST: ninguna sección válida.',
        CompilerPhase.SYNTACTIC,
        'SYN_NO_VALID_SECTIONS',
        { line: 1, column: 1 },
      );
    }

    return {
      kind: AstNodeKind.CV,
      children: branches,
      meta: {
        sourceTokenCount: filtered.length,
      },
    };
  }

  private buildBranchOrSkip(title: string, segment: Token[]): AstNode | undefined {
    const branch =
      title === '__preamble__' ? AstNodeKind.DATOS_PERSONALES : mapSectionTitleToBranch(title);

    if (!branch) {
      throw new CompilerError(
        `Sección no reconocida sintácticamente: "${title}".`,
        CompilerPhase.SYNTACTIC,
        'SYN_UNKNOWN_SECTION_TITLE',
        { line: segment[0]?.line, column: segment[0]?.column, offset: segment[0]?.start },
      );
    }

    const isMainSection =
      branch === AstNodeKind.DATOS_PERSONALES ||
      branch === AstNodeKind.EXPERIENCIA ||
      branch === AstNodeKind.EDUCACION ||
      branch === AstNodeKind.HABILIDADES;

    if (segment.length === 0) {
      if (title === '__preamble__') {
        return undefined;
      }
      if (isMainSection) {
        assertTokensValidForBranch(branch, []);
        return this.buildBranchAst(branch, title, []);
      }
      return undefined;
    }

    assertTokensValidForBranch(branch, segment);
    return this.buildBranchAst(branch, title, segment);
  }

  private buildBranchAst(kind: AstNodeKind, title: string, segment: Token[]): AstNode {
    const children = segment.map((t) => this.tokenToAstNode(t));

    return {
      kind,
      value: title,
      children,
      span: this.spanFromTokens(segment),
      meta: {
        normalizedTitle: title.trim().toLowerCase(),
      },
    };
  }

  private tokenToAstNode(token: Token): AstNode {
    const span = this.spanFromToken(token);

    if (token.type === TokenType.SKILL_TAG) {
      return {
        kind: AstNodeKind.SKILL_ITEM,
        value: token.lexeme,
        span,
        meta: { tokenType: TokenType.SKILL_TAG },
      };
    }

    if (token.type === TokenType.EMAIL) {
      return {
        kind: AstNodeKind.IDENTIFIER,
        value: token.lexeme,
        span,
        meta: { contactKind: 'email' },
      };
    }

    return {
      kind: AstNodeKind.TEXT_LINE,
      value: token.lexeme,
      span,
      meta: { tokenType: token.type },
    };
  }

  private spanFromToken(token: Token): SourceSpan {
    return {
      startLine: token.line,
      startColumn: token.column,
      endLine: token.line,
      endColumn: token.column + token.lexeme.length - 1,
    };
  }

  private spanFromTokens(tokens: Token[]): SourceSpan | undefined {
    if (tokens.length === 0) {
      return undefined;
    }
    const first = tokens[0];
    const last = tokens[tokens.length - 1];
    return {
      startLine: first.line,
      startColumn: first.column,
      endLine: last.line,
      endColumn: last.column + last.lexeme.length - 1,
    };
  }
}
