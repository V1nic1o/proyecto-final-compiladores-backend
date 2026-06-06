import { CompilerPhase } from './compiler-phase.enum';

/** Formato estándar de error expuesto por API (compilador / validación de CV). */
export interface CompilerErrorPayload {
  readonly phase: CompilerPhase;
  readonly code: string;
  readonly message: string;
  readonly line?: number;
}

export class CompilerError extends Error {
  constructor(
    message: string,
    public readonly phase: CompilerPhase,
    public readonly code: string,
    public readonly options?: {
      readonly cause?: unknown;
      readonly offset?: number;
      readonly line?: number;
      readonly column?: number;
    },
  ) {
    super(message, options?.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = 'CompilerError';
  }

  /** Cuerpo estable para HTTP (`phase`, `code`, `message`, `line` opcional). */
  toPayload(): CompilerErrorPayload {
    const payload: CompilerErrorPayload = {
      phase: this.phase,
      code: this.code,
      message: this.message,
    };
    if (this.options?.line !== undefined) {
      return { ...payload, line: this.options.line };
    }
    return payload;
  }

  static isCompilerError(value: unknown): value is CompilerError {
    return value instanceof CompilerError;
  }
}
