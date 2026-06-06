import type { Vacancy } from '@prisma/client';
import type { CandidateForMatching } from '../candidates/candidates.repository';
import { MatchingService } from './matching.service';

/** Candidato mínimo compatible con `CandidateForMatching` para pruebas de `MatchingService`. */
function makeCandidate(partial: {
  skills: { name: string }[];
  experiences: { startDate: Date | null; endDate: Date | null; role?: string }[];
  education: { degree: string; institution: string }[];
  languages?: string[];
}): CandidateForMatching {
  const now = new Date();
  return {
    id: 'test-candidate',
    name: 'Test',
    email: 'test@example.com',
    phone: null,
    languages: partial.languages ?? [],
    createdAt: now,
    updatedAt: now,
    skills: partial.skills.map((s, i) => ({
      id: `sk-${i}`,
      candidateId: 'test-candidate',
      name: s.name,
    })),
    experiences: partial.experiences.map((e, i) => ({
      id: `ex-${i}`,
      candidateId: 'test-candidate',
      company: 'Co',
      role: e.role ?? 'Dev',
      description: null,
      startDate: e.startDate,
      endDate: e.endDate,
    })),
    education: partial.education.map((ed, i) => ({
      id: `ed-${i}`,
      candidateId: 'test-candidate',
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
    id: 'test-vacancy',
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

describe('MatchingService — regresión integrada (titulación + ejes)', () => {
  const service = new MatchingService();

  it('degreeRequirementMet true cuando CV Ricardo-like vs Ing. Computación', () => {
    const candidate = makeCandidate({
      skills: [{ name: 'TypeScript' }],
      experiences: [{ startDate: new Date(Date.UTC(2020, 0, 1)), endDate: null }],
      education: [
        {
          degree: 'Licenciatura en Ciencias de la Computación',
          institution: 'Universidad Tecnológica Nacional',
        },
      ],
    });
    const vacancy = makeVacancy({
      requiredSkills: ['TypeScript'],
      requiredDegree: 'Ingeniería en Computación',
    });
    const b = service.computeCompatibility(candidate, vacancy);
    expect(b.educationScore).toBe(100);
    expect(b.degreeRequirementMet).toBe(true);
  });

  it('degreeRequirementMet false cuando titulaciones no alinean (química vs computación)', () => {
    const candidate = makeCandidate({
      skills: [{ name: 'TypeScript' }],
      experiences: [{ startDate: new Date(Date.UTC(2020, 0, 1)), endDate: null }],
      education: [{ degree: 'Licenciatura en Química', institution: 'Universidad X' }],
    });
    const vacancy = makeVacancy({
      requiredSkills: ['TypeScript'],
      requiredDegree: 'Ingeniería en Computación',
    });
    const b = service.computeCompatibility(candidate, vacancy);
    expect(b.educationScore).toBe(35);
    expect(b.degreeRequirementMet).toBe(false);
  });

  it('educación placeholder «Por definir» no otorga 35 frente a título exigido', () => {
    const candidate = makeCandidate({
      skills: [{ name: 'React' }],
      experiences: [],
      education: [{ degree: 'Por definir.', institution: 'Sin institución' }],
      languages: ['Inglés B2', 'Español'],
    });
    const vacancy = makeVacancy({
      requiredSkills: ['React'],
      requiredDegree: 'Ingeniería en Computación',
      minYearsExperience: 3,
    });
    const b = service.computeCompatibility(candidate, vacancy);
    expect(b.educationScore).toBe(0);
    expect(b.degreeRequirementMet).toBe(false);
  });

  it('rol «Senior» sin fechas aporta años implícitos frente a mínimo de vacante', () => {
    const candidate = makeCandidate({
      skills: [{ name: 'React' }],
      experiences: [
        { startDate: null, endDate: null, role: 'Senior Full Stack (React Focus)' },
      ],
      education: [{ degree: 'Por definir.', institution: 'Sin institución' }],
      languages: ['Inglés B2'],
    });
    const vacancy = makeVacancy({
      requiredSkills: ['React'],
      requiredDegree: 'Ingeniería en Computación',
      minYearsExperience: 3,
    });
    const b = service.computeCompatibility(candidate, vacancy);
    expect(b.experienceScore).toBe(100);
    expect(b.meetsMinimumYears).toBe(true);
  });

  it('penalización por skill incompatible', () => {
    const candidate = makeCandidate({
      skills: [{ name: 'PHP' }],
      experiences: [{ startDate: new Date(Date.UTC(2020, 0, 1)), endDate: null }],
      education: [{ degree: 'Ingeniería en Sistemas', institution: 'U' }],
    });
    const vacancy = makeVacancy({
      requiredSkills: ['TypeScript'],
      incompatibleSkills: ['PHP'],
      requiredDegree: null,
    });
    const b = service.computeCompatibility(candidate, vacancy);
    expect(b.conflictingSkillDetected).toBe(true);
    expect(b.compatibilityScore).toBeLessThan(100);
  });
});
