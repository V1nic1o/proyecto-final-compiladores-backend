import { computePotentialClassification } from './candidate-potential.heuristic';
import type { CompatibilityBreakdownCore } from './matching.types';

function core(p: Partial<CompatibilityBreakdownCore>): CompatibilityBreakdownCore {
  return {
    skillScore: 100,
    experienceScore: 100,
    educationScore: 100,
    languageScore: 100,
    compatibilityScore: 90,
    missingRequiredSkills: [],
    missingRequiredLanguages: [],
    meetsMinimumYears: true,
    degreeRequirementMet: true,
    conflictingSkillDetected: false,
    ...p,
  };
}

describe('computePotentialClassification', () => {
  it('conflicto de skill → BAJO inmediato', () => {
    const r = computePotentialClassification(core({ conflictingSkillDetected: true }));
    expect(r.potentialTier).toBe('BAJO');
    expect(r.potentialRationaleEs).toContain('incompatible');
  });

  it('sin años mínimos → BAJO', () => {
    const r = computePotentialClassification(core({ meetsMinimumYears: false }));
    expect(r.potentialTier).toBe('BAJO');
    expect(r.potentialRationaleEs).toContain('años');
  });

  it('sin título y score alto → MEDIO (mensaje título)', () => {
    const r = computePotentialClassification(
      core({
        degreeRequirementMet: false,
        compatibilityScore: 89,
        missingRequiredSkills: [],
      }),
    );
    expect(r.potentialTier).toBe('MEDIO');
    expect(r.potentialRationaleEs).toContain('título');
  });

  it('ALTO cuando todo cumple y score alto', () => {
    const r = computePotentialClassification(
      core({
        compatibilityScore: 85,
        missingRequiredSkills: [],
        missingRequiredLanguages: [],
        degreeRequirementMet: true,
      }),
    );
    expect(r.potentialTier).toBe('ALTO');
  });
});
