import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { buildNormalizedCvPlainText } from '../cv-format/cv-plain-text.builder';
import { coerceBodyToUploadCvJsonPlain } from './upload-cv-json.coerce';
import { UploadCvJsonDto, uploadCvJsonDtoToNormalized } from './upload-cv-json.dto';

const VACANCY_ID = '00000000-0000-4000-8000-000000000001';

/** Formato ficha / portfolio (snake_case) usado en el proyecto. */
const alejandroPortfolioJson = {
  candidato_id: 'ATS-9921',
  datos_personales: {
    nombre_completo: 'Alejandro Ruiz',
    rol_actual: 'Senior Backend Developer (Node/Nest)',
    correo: 'a.ruiz.tech@example.net',
  },
  skills: {
    principales: ['NestJS', 'PostgreSQL', 'Redis', 'Jest'],
    secundarias: ['React', 'AWS', 'Docker'],
  },
  niveles_idioma: {
    ingles: 'Upper Intermediate (B2)',
    espanol: 'Nativo',
  },
};

describe('JSON portfolio (snake_case) — Alejandro', () => {
  it('coerce + class-validator acepta el cuerpo y produce DTO válido', async () => {
    const plain = coerceBodyToUploadCvJsonPlain({
      ...alejandroPortfolioJson,
      vacancyId: VACANCY_ID,
    } as Record<string, unknown>);
    expect(plain.vacancyId).toBe(VACANCY_ID);
    expect(plain.datosPersonales).toMatchObject({
      email: 'a.ruiz.tech@example.net',
      nombre: 'Alejandro Ruiz',
    });
    expect(Array.isArray(plain.habilidades)).toBe(true);
    expect((plain.habilidades as string[]).length).toBe(7);

    const dto = plainToInstance(UploadCvJsonDto, plain);
    const errors = await validate(dto, { whitelist: true, forbidNonWhitelisted: true });
    expect(errors).toEqual([]);
    expect(dto.datosPersonales.email).toBe('a.ruiz.tech@example.net');
    expect(dto.experiencia?.length).toBe(1);
    expect(dto.experiencia?.[0]?.rol).toBe('Senior Backend Developer (Node/Nest)');
    expect(dto.experiencia?.[0]?.empresa).toBe('—');
    expect(dto.idiomas?.length).toBe(2);
    expect(dto.idiomas?.[0]).toContain('Inglés');
    expect(dto.idiomas?.[1]).toContain('Español');
  });

  it('uploadCvJsonDtoToNormalized + texto canónico incluye secciones esperadas', () => {
    const plain = coerceBodyToUploadCvJsonPlain({
      ...alejandroPortfolioJson,
      vacancyId: VACANCY_ID,
    } as Record<string, unknown>);
    const dto = plainToInstance(UploadCvJsonDto, plain);
    const norm = uploadCvJsonDtoToNormalized(dto);
    expect(norm.habilidades?.slice(0, 4)).toEqual(['NestJS', 'PostgreSQL', 'Redis', 'Jest']);
    expect(norm.habilidades?.slice(4)).toEqual(['React', 'AWS', 'Docker']);
    const text = buildNormalizedCvPlainText(norm);
    expect(text).toContain('a.ruiz.tech@example.net');
    expect(text).toContain('Alejandro Ruiz');
    expect(text).toContain('Senior Backend Developer');
    expect(text).toContain('Idiomas');
    expect(text).toMatch(/Inglés\s+Upper\s+Intermediate/i);
    expect(text).toMatch(/Español\s+Nativo/i);
    expect(text).toContain('• NestJS');
    expect(text).toContain('• React');
  });
});
