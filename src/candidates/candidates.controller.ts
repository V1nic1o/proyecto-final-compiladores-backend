import { BadRequestException, Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, UnprocessableEntityException, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOkResponse,
  ApiOperation,
  ApiPayloadTooLargeResponse,
  ApiQuery,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { CvUploadSource, UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { assertPdfUpload, MAX_PDF_BYTES } from '../common/pdf/pdf-file.validator';
import { PdfExtractorService } from '../common/services/pdf-extractor.service';
import { UploadCvDto } from './dto/upload-cv.dto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UploadCvJsonDto } from './dto/upload-cv-json.dto';
import {
  coerceBodyToUploadCvJsonPlain,
  flattenUploadCvJsonValidationErrors,
} from './dto/upload-cv-json.coerce';
import { UploadCvXmlDto } from './dto/upload-cv-xml.dto';
import { CandidateSummaryDto } from './dto/candidate-summary.dto';
import { CandidatesService } from './candidates.service';

@ApiTags('candidates')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.RECRUITER)
@Controller('candidates')
export class CandidatesController {
  constructor(
    private readonly candidatesService: CandidatesService,
    private readonly pdfExtractor: PdfExtractorService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Listar postulantes de una vacante (resumen)',
    description:
      'Solo candidatos que aplicaron a la vacante indicada (CV subido con esa vacante). Requiere query `vacancyId`.',
  })
  @ApiQuery({ name: 'vacancyId', required: true, format: 'uuid' })
  @ApiOkResponse({ type: [CandidateSummaryDto] })
  findAll(@Query('vacancyId', ParseUUIDPipe) vacancyId: string): Promise<CandidateSummaryDto[]> {
    return this.candidatesService.findSummariesByVacancy(vacancyId);
  }

  @Post('upload')
  @ApiOperation({
    summary: 'Subir CV en texto plano',
    description:
      'Compila el texto, mapea el AST a entidades y persiste candidato y postulación a la vacante indicada (`vacancyId`). Si el compilador falla pero hay un correo reconocible en el texto, igual se registra la postulación y la respuesta incluye `lastCompilerWarning`. Opcional: `requireSubstantive` (query o body).',
  })
  @ApiBody({ type: UploadCvDto })
  async upload(
    @Body() dto: UploadCvDto,
    @Query('strictSections') strictQuery?: string,
    @Query('requireSubstantive') substantiveQuery?: string,
  ) {
    const fromStrictQuery = strictQuery === 'true' || strictQuery === '1';
    const strict = dto.strictSections ?? fromStrictQuery;
    const fromSubQuery = substantiveQuery === 'true' || substantiveQuery === '1';
    const substantive = dto.requireSubstantiveContent ?? fromSubQuery;
    return this.candidatesService.uploadCv(dto.text, dto.vacancyId, {
      strictSections: strict,
      requireSubstantiveContent: substantive,
    });
  }

  @Post('upload-json')
  @ApiOperation({
    summary: 'Subir CV estructurado (JSON)',
    description:
      'Convierte el JSON a texto canónico y reutiliza el mismo pipeline que texto/PDF/XML. Requiere `vacancyId` y correo (`datosPersonales.email` o `datos_personales.correo`). Formato alternativo: `datos_personales` (nombre_completo, rol_actual), `skills` (principales/secundarias), `niveles_idioma`; se ignoran campos extra (p. ej. `candidato_id`).',
  })
  @ApiBody({ type: UploadCvJsonDto })
  async uploadJson(@Body() body: unknown) {
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('El cuerpo debe ser un objeto JSON.');
    }
    const plainObj = coerceBodyToUploadCvJsonPlain(body as Record<string, unknown>);
    const dto = plainToInstance(UploadCvJsonDto, plainObj);
    const errors = await validate(dto, { whitelist: true, forbidNonWhitelisted: true });
    if (errors.length > 0) {
      const lines = flattenUploadCvJsonValidationErrors(errors);
      throw new BadRequestException(`El JSON no cumple el esquema esperado: ${lines.join(' · ')}`);
    }
    return this.candidatesService.uploadCvFromJson(dto);
  }

  @Post('upload-xml')
  @ApiOperation({
    summary: 'Subir CV estructurado (XML)',
    description:
      'Analiza XML (raíz &lt;cv&gt; o variantes como &lt;curriculum_vitae&gt; con &lt;encabezado&gt;/&lt;contacto&gt;) y reutiliza el mismo pipeline. Requiere `vacancyId` y un correo reconocible (atributo email o texto en &lt;contacto&gt;, etc.).',
  })
  @ApiBody({ type: UploadCvXmlDto })
  async uploadXml(@Body() dto: UploadCvXmlDto) {
    return this.candidatesService.uploadCvFromXml(dto);
  }

  @Post('upload-pdf')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Subir CV como archivo PDF',
    description:
      'Extrae texto del PDF y reutiliza el mismo flujo que la carga en texto plano. Requiere query `vacancyId` (UUID de la vacante). Máximo 5 MB. El orden de secciones en el PDF puede ser libre (se normaliza en el AST). Si el análisis falla pero el texto contiene un correo válido, se guarda la postulación y `lastCompilerWarning` describe el fallo. Opcional: ?requireSubstantive=true.',
  })
  @ApiQuery({ name: 'vacancyId', required: true, format: 'uuid' })
  @ApiBody({
    description: 'Archivo PDF del CV',
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: `PDF (máx. ${MAX_PDF_BYTES / (1024 * 1024)} MB)`,
        },
      },
    },
  })
  @ApiPayloadTooLargeResponse({ description: 'Archivo mayor a 5 MB' })
  @ApiUnprocessableEntityResponse({
    description: 'PDF encriptado, corrupto o texto no extraíble',
  })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_PDF_BYTES },
    }),
  )
  async uploadPdf(
    @UploadedFile() file: Express.Multer.File,
    @Query('vacancyId', ParseUUIDPipe) vacancyId: string,
    @Query('strictSections') strictQuery?: string,
    @Query('requireSubstantive') substantiveQuery?: string,
  ) {
    assertPdfUpload(file);

    const text = await this.pdfExtractor.extractText(file.buffer);
    if (!text.trim()) {
      throw new UnprocessableEntityException({
        message:
          'No se extrajo texto legible del PDF (puede ser escaneo sin OCR, solo imágenes o fuentes embebidas). Prueba otro archivo, exporta «texto seleccionable» o usa POST /candidates/upload con texto plano.',
        reason: 'PDF_EMPTY_TEXT',
      });
    }

    const strict = strictQuery === 'true' || strictQuery === '1';
    const substantive = substantiveQuery === 'true' || substantiveQuery === '1';
    return this.candidatesService.uploadCv(text, vacancyId, {
      strictSections: strict,
      requireSubstantiveContent: substantive,
    }, CvUploadSource.PDF);
  }

  @Get(':candidateId/analysis-ast')
  @ApiOperation({
    summary: 'Último AST y texto crudo del análisis del candidato',
    description:
      'Sirve para documentación, depuración o imprimir el árbol sintáctico sin depender del frontend.',
  })
  @ApiOkResponse({
    description: 'AST serializado (JSON) y texto fuente del último CV procesado',
    schema: {
      type: 'object',
      properties: {
        candidateId: { type: 'string', format: 'uuid' },
        ast: { type: 'object', description: 'Árbol sintáctico del CV' },
        rawText: { type: 'string' },
      },
    },
  })
  async getLatestAnalysisAst(@Param('candidateId', ParseUUIDPipe) candidateId: string) {
    return this.candidatesService.getLatestAstJson(candidateId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener candidato por id (relaciones para ficha)' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.candidatesService.findOneWithRelations(id);
  }
}
