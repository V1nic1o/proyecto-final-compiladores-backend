import type { Vacancy } from '@prisma/client';
import type { CandidateForMatching } from '../candidates/candidates.repository';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { coerceBodyToUploadCvJsonPlain } from '../candidates/dto/upload-cv-json.coerce';
import { UploadCvJsonDto, uploadCvJsonDtoToNormalized } from '../candidates/dto/upload-cv-json.dto';
import { MatchingService } from './matching.service';

const VACANCY_ID = '00000000-0000-4000-8000-000000000002';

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

function makeCandidate(partial: {
  skills: { name: string }[];
  experiences: { startDate: Date | null; endDate: Date | null; role?: string }[];
  education: { degree: string; institution: string }[];
  languages?: string[];
}): CandidateForMatching {
  const now = new Date();
  return {
    id: 'test-candidate-json',
    name: 'Alejandro Ruiz',
    email: 'a.ruiz.tech@example.net',
    phone: null,
    languages: partial.languages ?? [],
    createdAt: now,
    updatedAt: now,
    skills: partial.skills.map((s, i) => ({
      id: `sk-${i}`,
      candidateId: 'test-candidate-json',
      name: s.name,
    })),
    experiences: partial.experiences.map((e, i) => ({
      id: `ex-${i}`,
      candidateId: 'test-candidate-json',
      company: 'Co',
      role: e.role ?? 'Dev',
      description: null,
      startDate: e.startDate,
      endDate: e.endDate,
    })),
    education: partial.education.map((ed, i) => ({
      id: `ed-${i}`,
      candidateId: 'test-candidate-json',
      degree: ed.degree,
      institution: ed.institution,
      startDate: null,
      endDate: null,
    })),
  } as CandidateForMatching;
}

function makeVacancy(partial: Partial<Vacancy> & Pick<Vacancy, 'requiredSkills'>): Vacancy {
  const now = new Date();
  return {
    id: 'test-vacancy-json',
    title: 'Vacante prueba',
    description: 'Descripción mínima de vacante.',
    requiredSkills: partial.requiredSkills,
    requiredLanguages: partial.requiredLanguages ?? [],
    incompatibleSkills: partial.incompatibleSkills ?? [],
    minYearsExperience: partial.minYearsExperience ?? 0,
    requiredDegree: partial.requiredDegree ?? null,
    createdAt: now,
    updatedAt: now,
    ...partial,
  } as Vacancy;
}

describe('MatchingService — candidato alineado con JSON portfolio Alejandro', () => {
  const service = new MatchingService();

  it('DTO normalizado expone rol senior + idiomas coherentes con el JSON', async () => {
    const plain = coerceBodyToUploadCvJsonPlain({
      ...alejandroPortfolioJson,
      vacancyId: VACANCY_ID,
    } as Record<string, unknown>);
    const dto = plainToInstance(UploadCvJsonDto, plain);
    const errors = await validate(dto, { whitelist: true, forbidNonWhitelisted: true });
    expect(errors).toEqual([]);
    const norm = uploadCvJsonDtoToNormalized(dto);
    expect(norm.experiencia?.[0]?.rol).toContain('Senior');
    expect(norm.idiomas?.some((l) => /inglés/i.test(l) && /b2/i.test(l))).toBe(true);
    expect(norm.idiomas?.some((l) => /español/i.test(l))).toBe(true);
  });

  it('años implícitos por «Senior» + placeholder educación: cumple mínimo 3 años y educación 0 si exige título', () => {
    const candidate = makeCandidate({
      skills: [
        { name: 'NestJS' },
        { name: 'PostgreSQL' },
        { name: 'Redis' },
        { name: 'Jest' },
        { name: 'React' },
        { name: 'AWS' },
        { name: 'Docker' },
      ],
      experiences: [{ startDate: null, endDate: null, role: 'Senior Backend Developer (Node/Nest)' }],
      education: [{ degree: 'Por definir.', institution: 'Sin institución' }],
      languages: ['Inglés Upper Intermediate (B2)', 'Español Nativo'],
    });
    const vacancy = makeVacancy({
      requiredSkills: ['NestJS', 'PostgreSQL', 'React'],
      requiredLanguages: ['Inglés técnico B2', 'Español nativo'],
      requiredDegree: 'Ingeniería en Computación',
      minYearsExperience: 3,
    });
    const b = service.computeCompatibility(candidate, vacancy);
    expect(b.experienceScore).toBe(100);
    expect(b.meetsMinimumYears).toBe(true);
    expect(b.educationScore).toBe(0);
    expect(b.languageScore).toBe(100);
  });
});
