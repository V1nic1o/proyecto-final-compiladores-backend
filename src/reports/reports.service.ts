import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { CandidatesRepository } from '../candidates/candidates.repository';
import { PrismaService } from '../database/prisma.service';
import { meetsFullVacancyRequirements } from '../matching/matching.types';
import { MatchingService } from '../matching/matching.service';
import { VacanciesRepository } from '../vacancies/vacancies.repository';

function isUuid(s: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s);
}

@Injectable()
export class ReportsService {
  constructor(
    private readonly candidatesRepository: CandidatesRepository,
    private readonly vacanciesRepository: VacanciesRepository,
    private readonly matchingService: MatchingService,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * PDF con datos del candidato, último análisis persistido y (opcional) compatibilidad vs vacante.
   */
  async buildCandidateVacancyPdf(
    candidateId: string,
    vacancyIdRaw?: string,
  ): Promise<{ buffer: Buffer; filename: string }> {
    const vacancyId = vacancyIdRaw?.trim() || undefined;
    if (vacancyId && !isUuid(vacancyId)) {
      throw new BadRequestException('Query vacancyId debe ser un UUID válido.');
    }

    const candidate = await this.candidatesRepository.findByIdWithRelations(candidateId);
    if (!candidate) {
      throw new NotFoundException(`Candidato ${candidateId} no encontrado`);
    }

    if (vacancyId) {
      const app = await this.prisma.application.findUnique({
        where: { vacancyId_candidateId: { vacancyId, candidateId } },
      });
      if (!app) {
        throw new ForbiddenException('El candidato no postuló a esa vacante; no se puede adjuntar matching.');
      }
    }

    const vacancy = vacancyId ? await this.vacanciesRepository.findById(vacancyId) : null;
    if (vacancyId && !vacancy) {
      throw new NotFoundException(`Vacante ${vacancyId} no encontrada`);
    }

    const breakdown =
      vacancy !== null ? this.matchingService.computeCompatibility(candidate, vacancy) : null;

    const analysis = candidate.analyses?.[0];

    const doc = new PDFDocument({
      size: 'A4',
      margin: 48,
      info: { Title: 'Informe ATS', Author: 'ATS' },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    const done = new Promise<Buffer>((resolve, reject) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
    });

    doc.fontSize(17).text('Informe de candidato (ATS + compilador)', { underline: true });
    doc.moveDown(0.6);
    doc.fontSize(10).fillColor('#444444').text(`Generado (UTC): ${new Date().toISOString().slice(0, 19)}Z`);
    doc.fillColor('#000000');
    doc.moveDown();

    doc.fontSize(13).text('1. Datos del candidato', { underline: true });
    doc.moveDown(0.4);
    doc.fontSize(10.5);
    doc.text(`Nombre: ${candidate.name}`);
    doc.text(`Correo: ${candidate.email}`);
    doc.text(`Teléfono: ${candidate.phone ?? '—'}`);
    if (candidate.languages?.length) {
      doc.text(`Idiomas (CV): ${candidate.languages.join(', ')}`);
    }
    doc.text(`Experiencias registradas: ${candidate.experiences?.length ?? 0}`);
    doc.text(`Educación registrada: ${candidate.education?.length ?? 0}`);
    doc.text(`Habilidades registradas: ${candidate.skills?.length ?? 0}`);
    doc.moveDown();

    doc.fontSize(13).text('2. Resultado del análisis del compilador', { underline: true });
    doc.moveDown(0.4);
    doc.fontSize(10.5);
    if (analysis) {
      doc.text(`Último análisis (id): ${analysis.id}`);
      if (analysis.compatibilityScore != null) {
        doc.text(`Puntuación persistida en análisis: ${String(analysis.compatibilityScore)}`);
      } else {
        doc.text('Puntuación persistida en análisis: no informada');
      }
      const sem = analysis.semanticErrors;
      const semJson = sem === null || sem === undefined ? 'null' : JSON.stringify(sem);
      const clipped = semJson.length > 1400 ? `${semJson.slice(0, 1400)}…` : semJson;
      doc.text('Diagnóstico semántico / JSON:', { continued: false });
      doc.font('Courier').fontSize(8.5).text(clipped, { width: 500 });
      doc.font('Helvetica').fontSize(10.5);
      doc.moveDown(0.3);
      doc.fillColor('#666666').fontSize(8.5).text(
        'El texto fuente completo del CV permanece en el sistema (no se incrusta en este PDF por tamaño).',
        { width: 500 },
      );
      doc.fillColor('#000000');
    } else {
      doc.text('No hay filas de análisis persistidas. Los datos de ficha provienen del último mapeo válido.');
    }
    doc.moveDown();

    doc.fontSize(13).text('3. Compatibilidad con vacante', { underline: true });
    doc.moveDown(0.4);
    doc.fontSize(10.5);
    if (vacancy && breakdown) {
      doc.text(`Vacante: ${vacancy.title}`);
      doc.text(`Id vacante: ${vacancy.id}`);
      doc.moveDown(0.2);
      doc.text(`Skills (eje 0–100): ${breakdown.skillScore}`);
      doc.text(`Experiencia: ${breakdown.experienceScore}`);
      doc.text(`Educación: ${breakdown.educationScore}`);
      doc.text(`Idiomas: ${breakdown.languageScore}`);
      doc.text(`COMPATIBILIDAD GLOBAL (0–100): ${breakdown.compatibilityScore}`);
      doc.moveDown(0.2);
      doc.fontSize(11).fillColor('#1e3a5f').text(`Clasificación heurística: ${breakdown.potentialTier}`);
      doc.fillColor('#000000').fontSize(9.5).text(breakdown.potentialRationaleEs, { width: 500 });
      doc.fontSize(10.5);
      doc.text(`Skills requeridos faltantes: ${breakdown.missingRequiredSkills.join(', ') || 'ninguno'}`);
      doc.text(`Idiomas requeridos faltantes: ${breakdown.missingRequiredLanguages.join(', ') || 'ninguno'}`);
      doc.text(`Cumple años mínimos: ${breakdown.meetsMinimumYears ? 'sí' : 'no'}`);
      doc.text(`Requisito de título: ${breakdown.degreeRequirementMet ? 'cumple' : 'no cumple'}`);
      doc.text(`Skill incompatible detectada: ${breakdown.conflictingSkillDetected ? 'sí' : 'no'}`);
    } else {
      doc.text(
        'No se incluyó vacante en la exportación. Repite la descarga con ?vacancyId=… desde una postulación válida.',
      );
    }

    doc.end();
    const buffer = await done;
    const filename = `informe_${this.safeFilenamePart(candidate.name)}_${candidateId.slice(0, 8)}.pdf`;
    return { buffer, filename };
  }

  /**
   * Listado en PDF (solo negro sobre blanco) de postulantes que cumplen el 100 % de requisitos de la vacante.
   */
  async buildVacancyFullComplianceApplicantsPdf(
    vacancyId: string,
  ): Promise<{ buffer: Buffer; filename: string }> {
    const vacancy = await this.vacanciesRepository.findById(vacancyId);
    if (!vacancy) {
      throw new NotFoundException(`Vacante ${vacancyId} no encontrada`);
    }

    const applicants = await this.candidatesRepository.findApplicantsForMatchingByVacancy(vacancyId);
    const matched: {
      name: string;
      email: string;
      compatibilityScore: number;
    }[] = [];
    for (const { candidate } of applicants) {
      const breakdown = this.matchingService.computeCompatibility(candidate, vacancy);
      if (meetsFullVacancyRequirements(breakdown)) {
        matched.push({
          name: candidate.name,
          email: candidate.email,
          compatibilityScore: breakdown.compatibilityScore,
        });
      }
    }
    matched.sort((a, b) => b.compatibilityScore - a.compatibilityScore);

    const doc = new PDFDocument({
      size: 'A4',
      margin: 48,
      info: {
        Title: `Postulantes — requisitos completos — ${vacancy.title}`,
        Author: 'ATS',
      },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    const done = new Promise<Buffer>((resolve, reject) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
    });

    const margin = 48;
    const bottom = doc.page.height - margin;
    const contentLeft = margin;
    const contentWidth = doc.page.width - margin * 2;

    const drawHRule = (yy: number) => {
      doc.save();
      doc.strokeColor('#000000').lineWidth(0.5).moveTo(contentLeft, yy).lineTo(contentLeft + contentWidth, yy).stroke();
      doc.restore();
    };

    doc.x = contentLeft;
    doc.y = margin;
    doc.fillColor('#000000').font('Helvetica-Bold').fontSize(16);
    doc.text('Postulantes con cumplimiento integral de requisitos', { width: contentWidth });
    doc.font('Helvetica').fontSize(10.5);
    doc.text(`Vacante: ${vacancy.title}`);
    doc.text(`Identificador: ${vacancy.id}`);
    doc.text(`Generado (UTC): ${new Date().toISOString().slice(0, 19)}Z`);
    doc.moveDown(0.35);
    doc.fontSize(9).text(
      'Criterio de inclusión: sin skills requeridas faltantes, sin idiomas requeridos faltantes, cumple años mínimos de experiencia, cumple requisito de título (si aplica) y sin skill incompatible con la vacante.',
      { width: contentWidth },
    );
    let y = doc.y + 10;
    drawHRule(y);
    y += 12;

    const filename = `postulantes_requisitos_completos_${this.safeFilenamePart(vacancy.title)}_${vacancyId.slice(0, 8)}.pdf`;

    if (matched.length === 0) {
      doc.font('Helvetica').fontSize(10.5).fillColor('#000000');
      doc.text(
        'No hay postulantes que cumplan todos los requisitos explícitos de esta vacante.',
        contentLeft,
        y,
        { width: contentWidth },
      );
      doc.end();
      const buffer = await done;
      return { buffer, filename };
    }

    const colNo = contentLeft;
    const colName = contentLeft + 26;
    const colEmail = contentLeft + 188;
    const colScore = contentLeft + contentWidth - 50;
    const rowH = 15;

    const drawTableHeader = (yy: number): number => {
      doc.font('Helvetica-Bold').fontSize(9).fillColor('#000000');
      doc.text('#', colNo, yy, { width: 22 });
      doc.text('Nombre', colName, yy, { width: 156 });
      doc.text('Correo', colEmail, yy, { width: colScore - colEmail - 8 });
      doc.text('Compat. %', colScore, yy, { width: 50, align: 'right' });
      const after = yy + rowH;
      drawHRule(after - 2);
      return after + 8;
    };

    y = drawTableHeader(y);

    doc.font('Helvetica').fontSize(9).fillColor('#000000');
    let index = 1;
    for (const row of matched) {
      if (y + rowH > bottom) {
        doc.addPage();
        doc.fillColor('#000000');
        y = margin + 24;
        y = drawTableHeader(y);
        doc.font('Helvetica').fontSize(9).fillColor('#000000');
      }
      doc.text(String(index), colNo, y, { width: 22 });
      doc.text(row.name, colName, y, { width: 156 });
      doc.text(row.email, colEmail, y, { width: colScore - colEmail - 8 });
      doc.text(row.compatibilityScore.toFixed(1), colScore, y, { width: 50, align: 'right' });
      y += rowH;
      index += 1;
    }

    y += 6;
    drawHRule(y);
    y += 10;
    doc.font('Helvetica').fontSize(8.5).text(`Total incluidos: ${matched.length}`, contentLeft, y, {
      width: contentWidth,
    });

    doc.end();
    const buffer = await done;
    return { buffer, filename };
  }

  private safeFilenamePart(name: string): string {
    const s = name.replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 36);
    return s.length > 0 ? s : 'candidato';
  }
}
