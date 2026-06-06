import { CvUploadSource } from '@prisma/client';
import { BadRequestException, HttpException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import type { CompileOptions } from '../compiler/interfaces/compile-result.interface';
import { CompilerError } from '../common/errors/compiler-error';
import { CompilerPhase } from '../common/errors/compiler-phase.enum';
import { AstMapperService } from '../compiler/ast-mapper.service';
import { CompilerService } from '../compiler/compiler.service';
import type { CandidateUploadResult } from './candidate-upload.types';
import { buildNormalizedCvPlainText } from './cv-format/cv-plain-text.builder';
import { normalizedCvFromXml } from './cv-format/cv-xml.parser';
import { uploadCvJsonDtoToNormalized, type UploadCvJsonDto } from './dto/upload-cv-json.dto';
import type { UploadCvXmlDto } from './dto/upload-cv-xml.dto';
import type { CandidateWithRelations } from './candidates.repository';
import { CandidatesRepository } from './candidates.repository';
import {
  compilerPayloadFromMapperFailure,
  extractCandidateIdentityFromRawText,
} from './extract-candidate-identity';

@Injectable()
export class CandidatesService {
  constructor(
    private readonly compiler: CompilerService,
    private readonly astMapper: AstMapperService,
    private readonly candidatesRepository: CandidatesRepository,
  ) {}

  async uploadCv(
    text: string,
    vacancyId: string,
    options?: CompileOptions,
    cvUploadSource: CvUploadSource = CvUploadSource.TEXT,
  ): Promise<CandidateUploadResult> {
    try {
      const { ast, symbolTable } = this.compiler.process(text, options);
      try {
        const payload = this.astMapper.mapCvAst(ast, text, symbolTable);
        const saved = await this.candidatesRepository.saveMappedCv(payload, vacancyId, cvUploadSource);
        return { ...saved, lastCompilerWarning: null };
      } catch (inner: unknown) {
        if (inner instanceof BadRequestException) {
          const body = inner.getResponse();
          const msg =
            typeof body === 'string'
              ? body
              : body && typeof body === 'object' && 'message' in body
                ? String((body as { message: unknown }).message)
                : inner.message;
          const identity = extractCandidateIdentityFromRawText(text);
          if (!identity) {
            throw new HttpException(
              {
                phase: CompilerPhase.SYNTACTIC,
                code: 'INPUT_MISSING_EMAIL_FOR_PERSISTENCE',
                message: msg,
                hint: 'Incluye al menos un correo electrónico reconocible en el texto para registrar la postulación aunque el mapeo falle.',
              },
              HttpStatus.BAD_REQUEST,
            );
          }
          const payload = compilerPayloadFromMapperFailure(msg);
          const saved = await this.candidatesRepository.saveFailedParseApplication({
            rawText: text,
            vacancyId,
            email: identity.email,
            displayName: identity.displayName,
            compilerPayload: payload,
            cvUploadSource,
          });
          return { ...saved, lastCompilerWarning: payload };
        }
        throw inner;
      }
    } catch (error: unknown) {
      if (CompilerError.isCompilerError(error)) {
        const identity = extractCandidateIdentityFromRawText(text);
        if (!identity) {
          throw new HttpException(
            {
              ...error.toPayload(),
              hint: 'No se detectó un correo electrónico válido en el texto; no se puede registrar el candidato. Agrega un correo reconocible o usa JSON/XML con email estructurado.',
            },
            HttpStatus.BAD_REQUEST,
          );
        }
        const saved = await this.candidatesRepository.saveFailedParseApplication({
          rawText: text,
          vacancyId,
          email: identity.email,
          displayName: identity.displayName,
          compilerPayload: error.toPayload(),
          cvUploadSource,
        });
        return { ...saved, lastCompilerWarning: error.toPayload() };
      }
      throw error;
    }
  }

  async uploadCvFromJson(dto: UploadCvJsonDto): Promise<CandidateUploadResult> {
    const normalized = uploadCvJsonDtoToNormalized(dto);
    const plain = buildNormalizedCvPlainText(normalized);
    return this.uploadCv(
      plain,
      dto.vacancyId,
      {
        strictSections: dto.strictSections === true,
        requireSubstantiveContent: dto.requireSubstantiveContent === true,
      },
      CvUploadSource.JSON,
    );
  }

  async uploadCvFromXml(dto: UploadCvXmlDto): Promise<CandidateUploadResult> {
    const normalized = normalizedCvFromXml(dto.xml);
    const email = normalized.datosPersonales?.email?.trim();
    if (!email) {
      throw new HttpException(
        {
          phase: CompilerPhase.SYNTACTIC,
          code: 'INPUT_XML_MISSING_EMAIL',
          message:
            'El XML debe incluir un correo en datos personales (por ejemplo atributo email en <datosPersonales>).',
        },
        HttpStatus.BAD_REQUEST,
      );
    }
    const plain = buildNormalizedCvPlainText(normalized);
    return this.uploadCv(
      plain,
      dto.vacancyId,
      {
        strictSections: dto.strictSections === true,
        requireSubstantiveContent: dto.requireSubstantiveContent === true,
      },
      CvUploadSource.XML,
    );
  }

  async getLatestAstJson(
    candidateId: string,
  ): Promise<{ candidateId: string; ast: unknown; rawText: string }> {
    const row = await this.candidatesRepository.findLatestAnalysisByCandidateId(candidateId);
    if (!row) {
      throw new NotFoundException(`No hay análisis guardado para el candidato ${candidateId}.`);
    }
    return {
      candidateId,
      ast: row.astJson,
      rawText: row.rawText,
    };
  }

  findSummariesByVacancy(vacancyId: string) {
    return this.candidatesRepository.findSummariesByVacancyId(vacancyId);
  }

  async findOneWithRelations(id: string): Promise<CandidateWithRelations> {
    const row = await this.candidatesRepository.findByIdWithRelations(id);
    if (!row) {
      throw new NotFoundException(`Candidato ${id} no encontrado`);
    }
    return row;
  }
}
