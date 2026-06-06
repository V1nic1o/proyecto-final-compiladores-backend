import { computeEducationAxisScore } from './strategies/education-match.strategy';

/**
 * Tabla amplia de regresión: localiza regresiones en titulación / equivalencias ICT
 * sin depender de Prisma ni del compilador.
 */
describe('computeEducationAxisScore — tabla exhaustiva', () => {
  const ricardoDegree =
    'Licenciatura en Ciencias de la Computación | Universidad Tecnológica Nacional';

  const cases: ReadonlyArray<{
    readonly name: string;
    readonly haystack: readonly string[];
    readonly required: string | null;
    readonly expected: number;
  }> = [
    { name: 'sin requisito', haystack: [ricardoDegree], required: null, expected: 100 },
    { name: 'requisito vacío', haystack: [ricardoDegree], required: '   ', expected: 100 },
    { name: 'sin estudios', haystack: [], required: 'Ingeniería', expected: 0 },

    { name: 'Ricardo vs Ing. Computación', haystack: [ricardoDegree], required: 'Ingeniería en Computación', expected: 100 },
    { name: 'Ricardo vs Ing. Informática (ICT afín)', haystack: [ricardoDegree], required: 'Ingeniería en Informática', expected: 100 },
    { name: 'Ricardo vs Ing. Sistemas (ICT afín)', haystack: [ricardoDegree], required: 'Ingeniería en Sistemas', expected: 100 },
    { name: 'Ricardo vs Ing. Software', haystack: [ricardoDegree], required: 'Ingeniería en Software', expected: 100 },
    { name: 'Ricardo vs Ciencia de datos', haystack: [ricardoDegree], required: 'Licenciatura en Ciencia de Datos', expected: 100 },
    { name: 'Ricardo vs BS Computer Science', haystack: [ricardoDegree], required: 'BS in Computer Science', expected: 100 },
    { name: 'Ricardo vs Ing. abreviada', haystack: [ricardoDegree], required: 'Ing. en Computación', expected: 100 },
    { name: 'comillas en requisito', haystack: [ricardoDegree], required: '“Ingeniería en Computación”', expected: 100 },
    { name: 'OR por líneas', haystack: [ricardoDegree], required: 'Medicina\nIngeniería en Computación', expected: 100 },
    { name: 'OR por pipe', haystack: [ricardoDegree], required: 'Arquitectura | Ingeniería en Computación', expected: 100 },

    { name: 'solo título sin institución en haystack', haystack: ['Licenciatura en Ciencias de la Computación'], required: 'Ingeniería en Computación', expected: 100 },
    { name: 'institución aporta palabra clave', haystack: ['Sin título | Universidad en Ciencias de la Computación'], required: 'Ingeniería en Computación', expected: 100 },

    { name: 'sistemas vs sistemas computacionales', haystack: ['Licenciatura en Ingeniería de Sistemas'], required: 'Ingeniería en Sistemas Computacionales', expected: 100 },

    { name: 'Derecho vs Psicología', haystack: ['Licenciatura en Derecho'], required: 'Licenciatura en Psicología', expected: 35 },
    { name: 'Música vs Sistemas', haystack: ['Licenciatura en Música'], required: 'Ingeniería en Sistemas', expected: 35 },
    { name: 'Química vs Computación', haystack: ['Licenciatura en Química'], required: 'Ingeniería en Computación', expected: 35 },
    { name: 'Medicina vs Informática', haystack: ['Licenciatura en Medicina'], required: 'Ingeniería en Informática', expected: 35 },
  ];

  it.each(cases)('$name → $expected', ({ haystack, required, expected }) => {
    expect(computeEducationAxisScore(haystack, required)).toBe(expected);
  });
});
