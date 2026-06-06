import { BadRequestException } from '@nestjs/common';

/** Límite de tamaño acordado con Multer (5 MiB). */
export const MAX_PDF_BYTES = 5 * 1024 * 1024;

export function assertPdfUpload(
  file: Express.Multer.File | undefined,
): asserts file is Express.Multer.File {
  if (!file) {
    throw new BadRequestException('Debes adjuntar un archivo en el campo "file".');
  }

  const mime = (file.mimetype ?? '').toLowerCase();
  if (mime !== 'application/pdf' && mime !== 'application/x-pdf') {
    throw new BadRequestException(
      `Tipo de archivo no válido (${file.mimetype}). Solo se admite application/pdf.`,
    );
  }

  if (!file.buffer?.length) {
    throw new BadRequestException('El archivo está vacío o no se pudo leer en memoria.');
  }

  const header = file.buffer.subarray(0, Math.min(5, file.buffer.length)).toString('latin1');
  if (!header.startsWith('%PDF')) {
    throw new BadRequestException('El contenido no parece un PDF válido (cabecera %PDF ausente).');
  }

  if (file.size > MAX_PDF_BYTES) {
    throw new BadRequestException(
      `El archivo supera el máximo permitido (${MAX_PDF_BYTES / (1024 * 1024)} MB).`,
    );
  }
}
