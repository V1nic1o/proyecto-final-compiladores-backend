import { Module } from '@nestjs/common';
import { PdfExtractorService } from './services/pdf-extractor.service';

/**
 * Utilidades y piezas compartidas (pipes, filtros, guards, constantes).
 * Los subdominios se añadirán en archivos dedicados dentro de esta carpeta.
 */
@Module({
  providers: [PdfExtractorService],
  exports: [PdfExtractorService],
})
export class CommonModule {}
