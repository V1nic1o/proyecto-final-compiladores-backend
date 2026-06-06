import { computeSkillMatchScore, listMissingRequiredSkills } from './skill-match.strategy';

describe('skill-match — regresión', () => {
  it('sin skills requeridas → 100 y sin faltantes', () => {
    expect(computeSkillMatchScore(['X'], [])).toBe(100);
    expect(listMissingRequiredSkills(['X'], [])).toEqual([]);
  });

  it.each([
    { cand: ['TypeScript', 'React'], req: ['TypeScript', 'React'], score: 100, missing: 0 },
    { cand: ['typescript'], req: ['TypeScript'], score: 100, missing: 0 },
    { cand: ['REST APIs'], req: ['REST APIs'], score: 100, missing: 0 },
    { cand: ['Node.js'], req: ['Node'], score: 100, missing: 0 },
    { cand: ['Go'], req: ['TypeScript', 'Go'], score: 50, missing: 1 },
    { cand: [], req: ['A'], score: 0, missing: 1 },
  ])('score $score / faltantes $missing', ({ cand, req, score, missing }) => {
    expect(computeSkillMatchScore(cand, req)).toBe(score);
    expect(listMissingRequiredSkills(cand, req).length).toBe(missing);
  });
});
