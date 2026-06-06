import type { CandidateWithRelations } from './candidates.repository';
import type { CompilerErrorPayload } from '../common/errors/compiler-error';

/** Respuesta de POST upload: candidato persistido y aviso si el parseo/mapa falló pero se guardó la postulación. */
export type CandidateUploadResult = CandidateWithRelations & {
  lastCompilerWarning: CompilerErrorPayload | null;
};
