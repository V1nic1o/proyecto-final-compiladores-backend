import { Injectable } from '@nestjs/common';
import type { Vacancy } from '@prisma/client';
import type { CandidateForMatching } from '../candidates/candidates.repository';
import { inferImpliedYearsWhenNoDatedExperience } from './experience-role-inference.util';
import { sumExperienceDecimalYears } from './experience-years.util';
import type { CompatibilityBreakdown } from './matching.types';
import {
  INCOMPATIBLE_SKILL_PENALTY,
  MATCH_WEIGHTS,
  MATCH_WEIGHTS_WITH_LANGUAGE,
} from './matching.types';
import { computeEducationAxisScore } from './strategies/education-match.strategy';
import { computeExperienceAxisScore } from './strategies/experience-match.strategy';
import { computePotentialClassification } from './candidate-potential.heuristic';
import {
  computeLanguageAxisScore,
  listMissingRequiredLanguages,
} from './strategies/language-match.strategy';
import {
  computeSkillMatchScore,
  listMissingRequiredSkills,
  normalizeSkillLabel,
} from './strategies/skill-match.strategy';

@Injectable()
export class MatchingService {
  computeCompatibility(candidate: CandidateForMatching, vacancy: Vacancy): CompatibilityBreakdown {
    const fromDates = sumExperienceDecimalYears(candidate.experiences);
    const impliedYears =
      fromDates > 0
        ? 0
        : inferImpliedYearsWhenNoDatedExperience(
            candidate.experiences.map((e) => ({ startDate: e.startDate, role: e.role })),
          );
    const totalYears = fromDates + impliedYears;

    const skillScore = computeSkillMatchScore(
      candidate.skills.map((s) => s.name),
      vacancy.requiredSkills,
    );

    const experienceScore = computeExperienceAxisScore(totalYears, vacancy.minYearsExperience);

    const educationScore = computeEducationAxisScore(
      candidate.education.map((e) =>
        [e.degree, e.institution]
          .map((x) => (typeof x === 'string' ? x.trim() : ''))
          .filter(Boolean)
          .join(' | '),
      ),
      vacancy.requiredDegree,
    );

    const requiredLang = vacancy.requiredLanguages ?? [];
    const candidateLangs = candidate.languages ?? [];

    const languageScore = computeLanguageAxisScore(candidateLangs, requiredLang);

    const missingRequiredSkills = listMissingRequiredSkills(
      candidate.skills.map((s) => s.name),
      vacancy.requiredSkills,
    );

    const missingRequiredLanguages = listMissingRequiredLanguages(candidateLangs, requiredLang);

    const meetsMinimumYears =
      vacancy.minYearsExperience <= 0 || totalYears >= vacancy.minYearsExperience;

    const degreeRequirementMet = educationScore >= 100;

    const conflictingSkillDetected = this.detectConflictingSkill(candidate, vacancy);

    const useLangWeights = requiredLang.length > 0;

    let compatibilityScore: number;
    if (useLangWeights) {
      const w = MATCH_WEIGHTS_WITH_LANGUAGE;
      compatibilityScore =
        skillScore * w.skills +
        experienceScore * w.experience +
        educationScore * w.education +
        languageScore * w.language;
    } else {
      compatibilityScore =
        skillScore * MATCH_WEIGHTS.skills +
        experienceScore * MATCH_WEIGHTS.experience +
        educationScore * MATCH_WEIGHTS.education;
    }

    if (conflictingSkillDetected) {
      compatibilityScore *= INCOMPATIBLE_SKILL_PENALTY;
    }

    const base = {
      skillScore: round2(skillScore),
      experienceScore: round2(experienceScore),
      educationScore: round2(educationScore),
      languageScore: round2(languageScore),
      compatibilityScore: round2(compatibilityScore),
      missingRequiredSkills,
      missingRequiredLanguages,
      meetsMinimumYears,
      degreeRequirementMet,
      conflictingSkillDetected,
    };
    const tier = computePotentialClassification(base);
    return { ...base, ...tier };
  }

  private detectConflictingSkill(candidate: CandidateForMatching, vacancy: Vacancy): boolean {
    const incompatible = vacancy.incompatibleSkills ?? [];
    if (!incompatible.length) {
      return false;
    }
    const cand = new Set(candidate.skills.map((s) => normalizeSkillLabel(s.name)));
    for (const bad of incompatible) {
      const k = normalizeSkillLabel(bad);
      if (!k) {
        continue;
      }
      if (cand.has(k)) {
        return true;
      }
      for (const c of cand) {
        if (c.includes(k) || k.includes(c)) {
          return true;
        }
      }
    }
    return false;
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
