import { decimalYearsBetween, sumExperienceDecimalYears } from './experience-years.util';

describe('experience-years.util', () => {
  it('decimalYearsBetween respeta orden', () => {
    const a = new Date(Date.UTC(2020, 0, 1));
    const b = new Date(Date.UTC(2022, 0, 1));
    expect(decimalYearsBetween(a, b)).toBeGreaterThan(1.9);
    expect(decimalYearsBetween(b, a)).toBe(0);
  });

  it('sumExperienceDecimalYears ignora filas sin startDate', () => {
    const ref = new Date(Date.UTC(2024, 0, 1));
    const sum = sumExperienceDecimalYears(
      [
        { startDate: null, endDate: null },
        { startDate: new Date(Date.UTC(2020, 0, 1)), endDate: new Date(Date.UTC(2022, 0, 1)) },
      ],
      ref,
    );
    expect(sum).toBeGreaterThan(1.9);
    expect(sum).toBeLessThan(2.1);
  });

  it('empleo actual: endDate null usa referencia', () => {
    const ref = new Date(Date.UTC(2024, 6, 1));
    const y = sumExperienceDecimalYears(
      [{ startDate: new Date(Date.UTC(2020, 0, 1)), endDate: null }],
      ref,
    );
    expect(y).toBeGreaterThan(4);
  });
});
