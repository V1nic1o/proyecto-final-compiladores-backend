/**
 * Suma años de experiencia en decimales usando duración calendario (ms),
 * considerando meses y días como fracción de año medio (~365.25 días).
 */
const MS_PER_YEAR = 365.25 * 24 * 60 * 60 * 1000;

export function decimalYearsBetween(start: Date, end: Date): number {
  const a = start.getTime();
  const b = end.getTime();
  if (b <= a) {
    return 0;
  }
  return (b - a) / MS_PER_YEAR;
}

export function sumExperienceDecimalYears(
  experiences: ReadonlyArray<{ startDate: Date | null; endDate: Date | null }>,
  referenceDate: Date = new Date(),
): number {
  let sum = 0;
  for (const row of experiences) {
    if (!row.startDate) {
      continue;
    }
    const end = row.endDate ?? referenceDate;
    sum += decimalYearsBetween(row.startDate, end);
  }
  return sum;
}
