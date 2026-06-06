import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { FormatError, PasswordException, PDFParse } from 'pdf-parse';

@Injectable()
export class PdfExtractorService {
  /**
   * Extrae texto plano del PDF y lo normaliza para el compilador (PDFs reales suelen traer saltos raros).
   */
  async extractText(buffer: Buffer): Promise<string> {
    const parser = new PDFParse({ data: new Uint8Array(buffer) });
    try {
      const textResult = await parser.getText();
      const raw = typeof textResult.text === 'string' ? textResult.text : '';
      return this.normalizeExtractedPdfText(raw);
    } catch (cause) {
      throw this.mapPdfFailure(cause);
    } finally {
      await parser.destroy().catch(() => undefined);
    }
  }

  /** Limpieza heurística post-extracción (no OCR). */
  private normalizeExtractedPdfText(raw: string): string {
    let s = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    s = s.replace(/\u0000/g, '');
    s = s.replace(/[\u00AD\u200B-\u200D\uFEFF]/g, '');
    s = s.replace(/\f/g, '\n');
    s = s.replace(/-\n(?=\p{L})/gu, '');
    s = s.replace(/[ \t]+\n/g, '\n');
    s = s.replace(/\n{3,}/g, '\n\n');
    s = s.replace(/[ \t]{2,}/g, ' ');
    return s.trim();
  }

  private mapPdfFailure(cause: unknown): UnprocessableEntityException {
    if (cause instanceof PasswordException) {
      return new UnprocessableEntityException({
        message:
          'El PDF está protegido por contraseña o encriptado. Sube una versión sin protección o usa la carga en texto plano.',
        reason: 'PDF_ENCRYPTED_OR_PROTECTED',
      });
    }

    if (cause instanceof FormatError) {
      return new UnprocessableEntityException({
        message: 'El archivo PDF está corrupto o tiene una estructura inválida.',
        reason: 'PDF_CORRUPT',
      });
    }

    const message = cause instanceof Error ? cause.message : String(cause);
    const lower = message.toLowerCase();

    if (lower.includes('encrypt') || lower.includes('password') || lower.includes('protected')) {
      return new UnprocessableEntityException({
        message:
          'El PDF está protegido por contraseña o encriptado. Sube una versión sin protección o usa la carga en texto plano.',
        reason: 'PDF_ENCRYPTED_OR_PROTECTED',
      });
    }

    return new UnprocessableEntityException({
      message: 'No se pudo procesar el PDF. Verifica que sea un archivo PDF válido.',
      reason: 'PDF_PARSE_FAILED',
      detail: message,
    });
  }
}
