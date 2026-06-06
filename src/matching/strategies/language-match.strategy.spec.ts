import { computeLanguageAxisScore, listMissingRequiredLanguages } from './language-match.strategy';

describe('language-match — regresión', () => {
  it('sin idiomas requeridos → 100', () => {
    expect(computeLanguageAxisScore([], [])).toBe(100);
    expect(listMissingRequiredLanguages([], [])).toEqual([]);
  });

  it.each([
    {
      name: 'inglés B2 en CV vs requisito',
      cand: ['Inglés: Nivel B2 (técnico)', 'Español nativo'],
      req: ['Inglés técnico B2', 'Español nativo'],
      score: 100,
    },
    {
      name: 'English en CV',
      cand: ['English C1'],
      req: ['Inglés intermedio'],
      score: 100,
    },
    {
      name: 'falta francés',
      cand: ['Español nativo'],
      req: ['Francés B1'],
      score: 0,
    },
  ])('$name', ({ cand, req, score }) => {
    expect(computeLanguageAxisScore(cand, req)).toBe(score);
  });
});
