import type { Vacancy } from '@prisma/client';
import { buildNormalizedCvPlainText } from '../candidates/cv-format/cv-plain-text.builder';
import type { NormalizedCvInput } from '../candidates/cv-format/cv-normalized.types';
import type { CandidateForMatching } from '../candidates/candidates.repository';
import { AstMapperService } from './ast-mapper.service';
import { CompilerService } from './compiler.service';
import { LexerService } from './lexer/lexer.service';
import { ParserService } from './parser/parser.service';
import { SemanticCheckerService } from './semantic/semantic-checker.service';
import type { MappedCvPayload } from './ast-mapper.types';
import { MatchingService } from '../matching/matching.service';

/** Equivale al texto canónico que genera JSON portfolio (Alejandro) vía `buildNormalizedCvPlainText`. */
const alejandroNormalizedInput: NormalizedCvInput = {
  datosPersonales: {
    nombre: 'Alejandro Ruiz',
    email: 'a.ruiz.tech@example.net',
  },
  experiencia: [
    { empresa: '—', rol: 'Senior Backend Developer (Node/Nest)', periodo: undefined },
  ],
  educacion: undefined,
  habilidades: ['NestJS', 'PostgreSQL', 'Redis', 'Jest', 'React', 'AWS', 'Docker'],
  idiomas: ['Inglés Upper Intermediate (B2)', 'Español Nativo'],
};

function mappedPayloadToCandidate(mapped: MappedCvPayload): CandidateForMatching {
  const now = new Date();
  return {
    id: 'plain-pipeline-test',
    name: mapped.name,
    email: mapped.email,
    phone: mapped.phone,
    languages: [...mapped.languages],
    createdAt: now,
    updatedAt: now,
    skills: mapped.skills.map((s, i) => ({
      id: `sk-${i}`,
      candidateId: 'plain-pipeline-test',
      name: s.name,
    })),
    experiences: mapped.experiences.map((e, i) => ({
      id: `ex-${i}`,
      candidateId: 'plain-pipeline-test',
      company: e.company,
      role: e.role,
      description: e.description,
      startDate: e.startDate,
      endDate: e.endDate,
    })),
    education: mapped.education.map((ed, i) => ({
      id: `ed-${i}`,
      candidateId: 'plain-pipeline-test',
      degree: ed.degree,
      institution: ed.institution,
      startDate: ed.startDate,
      endDate: ed.endDate,
    })),
  } as CandidateForMatching;
}

function makeVacancy(partial: Partial<Vacancy> & Pick<Vacancy, 'requiredSkills'>): Vacancy {
  const now = new Date();
  return {
    id: 'vac-plain-test',
    title: 'Vacante',
    description: 'Desc',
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

describe('Texto plano / PDF (mismo compile): plantilla canónica → matching sin regresión', () => {
  let compiler: CompilerService;
  let mapper: AstMapperService;
  let matching: MatchingService;

  beforeEach(() => {
    compiler = new CompilerService(
      new LexerService(),
      new ParserService(),
      new SemanticCheckerService(),
    );
    mapper = new AstMapperService();
    matching = new MatchingService();
  });

  it('mismo CV que JSON portfolio: educación placeholder no da 35; Senior sin fechas cumple años mínimos', () => {
    const plain = buildNormalizedCvPlainText(alejandroNormalizedInput);
    const { ast, symbolTable } = compiler.process(plain);
    const mapped = mapper.mapCvAst(ast, plain, symbolTable);

    expect(mapped.email).toBe('a.ruiz.tech@example.net');
    expect(mapped.languages.length).toBeGreaterThanOrEqual(1);
    const joinedLang = mapped.languages.join(' ').toLowerCase();
    expect(joinedLang).toMatch(/ingl|españ|espanol/);

    const cand = mappedPayloadToCandidate(mapped);
    expect(mapped.education.length).toBe(1);
    expect(mapped.education[0]?.degree).toMatch(/por definir/i);
    expect(mapped.education[0]?.institution).toMatch(/sin instituci/i);
    const vacancy = makeVacancy({
      requiredSkills: ['NestJS', 'PostgreSQL', 'React'],
      requiredLanguages: ['Inglés técnico B2', 'Español nativo'],
      requiredDegree: 'Ingeniería en Computación',
      minYearsExperience: 3,
    });
    const b = matching.computeCompatibility(cand, vacancy);
    expect(b.educationScore).toBe(0);
    expect(b.experienceScore).toBe(100);
    expect(b.meetsMinimumYears).toBe(true);
    expect(b.languageScore).toBe(100);
  });
});
