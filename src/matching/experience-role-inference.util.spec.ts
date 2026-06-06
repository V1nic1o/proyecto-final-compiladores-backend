import { inferImpliedYearsWhenNoDatedExperience } from './experience-role-inference.util';

describe('inferImpliedYearsWhenNoDatedExperience', () => {
  it('devuelve 0 si hay al menos una experiencia con fecha', () => {
    expect(
      inferImpliedYearsWhenNoDatedExperience([
        { startDate: new Date('2020-01-01'), role: 'Senior Dev' },
        { startDate: null, role: 'Junior' },
      ]),
    ).toBe(0);
  });

  it('infiera años desde «Senior» cuando todo es sin fecha', () => {
    expect(
      inferImpliedYearsWhenNoDatedExperience([
        { startDate: null, role: 'Senior Full Stack (React Focus)' },
      ]),
    ).toBe(5);
  });

  it('toma el máximo entre varias filas sin fecha', () => {
    expect(
      inferImpliedYearsWhenNoDatedExperience([
        { startDate: null, role: 'Intern' },
        { startDate: null, role: 'Senior Backend' },
      ]),
    ).toBe(5);
  });

  it('sin señales de nivel → 0', () => {
    expect(inferImpliedYearsWhenNoDatedExperience([{ startDate: null, role: 'Developer' }])).toBe(0);
  });
});
