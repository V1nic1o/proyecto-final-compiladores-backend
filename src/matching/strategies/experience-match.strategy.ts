/**
 * Puntuación 0–100 para el eje experiencia (30% del total global).
 * Si no hay mínimo requerido, se otorgan todos los puntos del eje.
 */
export function computeExperienceAxisScore(totalYears: number, minYearsRequired: number): number {
  if (minYearsRequired <= 0) {
    return 100;
  }
  if (totalYears >= minYearsRequired) {
    return 100;
  }
  return Math.min(100, (totalYears / minYearsRequired) * 100);
}
