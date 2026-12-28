import { AnalysisResult } from '../../shared/types/analysis.types';
import { MAX_QUESTIONS } from '../../resume/structure/questions';
import { SECTION_TYPES } from '../../resume/resume-content';
import { QuestionKind } from '@prisma/client';
import { VALID_CANDIDATE_LEVELS } from '../../shared/config/candidates.config';

const SCORE_KEYS = [
  'formatacao',
  'clareza',
  'experiencia',
  'habilidades',
  'impacto',
];
const SECTION_KEYS = [
  'resumoProfissional',
  'experiencias',
  'habilidades',
  'organizacaoGeral',
];

const text = { type: 'string' };
const number = { type: 'number', minimum: 0, maximum: 100 };
const list = { type: 'array', items: text };

const object = (properties: Record<string, unknown>) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const sameType = (keys: string[], type: unknown) =>
  object(Object.fromEntries(keys.map((key) => [key, type])));

const line = { type: 'integer', minimum: 1 };
const lines = { type: 'array', items: line };

/** A IA devolve números de linha: o texto do currículo não passa por ela. */
const structure = object({
  nameLine: line,
  titleLine: { type: ['integer', 'null'] },
  sections: {
    type: 'array',
    items: object({
      type: { type: 'string', enum: [...SECTION_TYPES] },
      titleLine: { type: ['integer', 'null'] },
      entries: {
        type: 'array',
        items: object({
          head: lines,
          org: { type: ['string', 'null'] },
          role: { type: ['string', 'null'] },
          period: { type: ['string', 'null'] },
          items: {
            type: 'array',
            items: { ...lines, minItems: 2, maxItems: 2 },
          },
        }),
      },
    }),
  },
  weakLines: lines,
});

const questions = {
  type: 'array',
  maxItems: MAX_QUESTIONS,
  items: object({
    line,
    kind: { type: 'string', enum: Object.values(QuestionKind) },
    text,
  }),
};

/** Formato pedido ao Gemini na primeira chamada. */
export function buildResponseSchema(withJob: boolean) {
  return object({ analysis: analysisSchema(withJob), structure, questions });
}

/** Formato da segunda chamada. */
export const REWRITE_SCHEMA = object({
  items: {
    type: 'array',
    items: object({ id: text, text, strong: { ...list, maxItems: 2 } }),
  },
});

function analysisSchema(withJob: boolean) {
  return object({
    scores: sameType(SCORE_KEYS, number),
    atsScore: number,
    generalSummary: object({
      estimatedLevel: { type: 'string', enum: VALID_CANDIDATE_LEVELS },
      overallOverview: text,
    }),
    strengths: list,
    weaknesses: list,
    suggestions: list,
    sectionFeedback: sameType(SECTION_KEYS, text),
    ...(withJob && {
      jobMatch: object({
        adherencePercentage: number,
        mainGaps: list,
        missingKeywords: list,
        suggestions: list,
      }),
    }),
  });
}

const isText = (value: unknown) => typeof value === 'string';
const isScore = (value: unknown) =>
  typeof value === 'number' && value >= 0 && value <= 100;
const isList = (value: unknown) => Array.isArray(value) && value.every(isText);

/** Nome do primeiro campo fora do combinado, ou null quando está tudo certo. */
export function findInvalidField(
  result: Partial<AnalysisResult & { jobMatch: any }> | null,
  withJob: boolean,
): string | null {
  const checks: Record<string, boolean> = {
    scores: SCORE_KEYS.every((key) => isScore(result?.scores?.[key])),
    atsScore: isScore(result?.atsScore),
    estimatedLevel: VALID_CANDIDATE_LEVELS.includes(
      result?.generalSummary?.estimatedLevel as any,
    ),
    overallOverview: Boolean(
      isText(result?.generalSummary?.overallOverview) &&
      result.generalSummary.overallOverview.trim(),
    ),
    strengths: isList(result?.strengths),
    weaknesses: isList(result?.weaknesses),
    suggestions: isList(result?.suggestions),
    sectionFeedback: SECTION_KEYS.every((key) =>
      isText(result?.sectionFeedback?.[key]),
    ),
  };

  if (withJob) {
    const jobMatch = result?.jobMatch;
    checks.jobMatch =
      isScore(jobMatch?.adherencePercentage) &&
      isList(jobMatch?.mainGaps) &&
      isList(jobMatch?.missingKeywords) &&
      isList(jobMatch?.suggestions);
  }

  return Object.keys(checks).find((field) => !checks[field]) ?? null;
}
