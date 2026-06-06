import { CompilerError } from '../../common/errors/compiler-error';
import { CompilerPhase } from '../../common/errors/compiler-phase.enum';
import { AstNodeKind } from '../interfaces/ast-node.interface';
import type { Token } from '../interfaces/token.interface';
import { TokenType } from '../interfaces/token.interface';
import type { CvBranchKind } from './cv-branch.mapper';

export function assertTokensValidForBranch(branch: CvBranchKind, tokens: Token[]): void {
  if (tokens.length === 0) {
    return;
  }

  const first = tokens[0];
  if (!first) {
    return;
  }

  if (branch === AstNodeKind.DATOS_PERSONALES && first.type === TokenType.DATE) {
    throw new CompilerError(
      'Token fuera de lugar: se esperaba nombre o datos de contacto y apareció una fecha.',
      CompilerPhase.SYNTACTIC,
      'SYN_DATE_NOT_ALLOWED_FIRST_IN_DATOS',
      { line: first.line, column: first.column, offset: first.start },
    );
  }
}
