import { Prisma } from '@prisma/client';
import { hidePersonalData } from '../../resume/hide-personal-data';
import { GuardSource } from '../../resume/facts/guard';
import { Tense, tenseOf } from '../../resume/facts/tense';
import { periodTense } from '../../resume/pdf/experience-time';
import { StoredSection } from '../../resume/structure/resume-structure';

export const MAX_ITEMS = 25;
export const MAX_CHARACTERS = 9000;

export const REWRITE_FIELDS = {
  items: { orderBy: { position: 'asc' }, include: { question: true } },
  analysis: {
    select: {
      userId: true,
      candidateLevel: true,
      jobDescription: true,
      jobMatch: true,
    },
  },
} satisfies Prisma.ResumeInclude;

export type ResumeToRewrite = Prisma.ResumeGetPayload<{
  include: typeof REWRITE_FIELDS;
}>;

/** O que a IA recebe de cada trecho. */
export interface RewriteRequest {
  id: string;
  texto: string;
  cabecalho?: string;
  /** Tempo verbal da frase nova. */
  tempo?: 'presente' | 'passado' | 'presente ou passado';
  pergunta?: string;
  resposta?: string;
}

export interface PlannedItem {
  itemId: string;
  request: RewriteRequest;
  source: GuardSource;
}

/**
 * Escolhe os trechos que cabem na chamada: primeiro os que têm resposta, depois
 * na ordem do currículo, que costuma ser do mais recente ao mais antigo.
 */
export function planRewrite({
  items,
  structure,
  analysis,
}: ResumeToRewrite): PlannedItem[] {
  const sections = structure as unknown as StoredSection[];
  const profile = itemsOf(sections, 'PROFILE');
  const periods = periodsOf(sections);
  const missingKeywords = (analysis.jobMatch as any)?.missingKeywords ?? [];

  const planned = items.map((item, index): PlannedItem => {
    const isProfile = profile.has(item.id);
    const answer = item.question?.answer
      ? hidePersonalData(item.question.answer)
      : null;
    const period = periods.get(item.id) ?? null;
    const tense = tenseOf(item.originalText);
    return {
      itemId: item.id,
      request: {
        id: `t${index + 1}`,
        ...(!isProfile && item.answerScope && { cabecalho: item.answerScope }),
        texto: item.originalText,
        ...((tense || period) && { tempo: tenseToWrite(tense, period) }),
        ...(answer && { pergunta: item.question.text, resposta: answer }),
      },
      source: {
        original: item.originalText,
        answer,
        ...(isProfile
          ? { wholeResume: item.answerScope }
          : { head: item.answerScope }),
        period,
        job: analysis.jobDescription,
        missingKeywords,
      },
    };
  });

  let characters = 0;
  return [
    ...planned.filter(({ source }) => source.answer),
    ...planned.filter(({ source }) => !source.answer),
  ]
    .slice(0, MAX_ITEMS)
    .filter(({ request }) => {
      const size = Object.values(request).join('').length;
      if (characters + size > MAX_CHARACTERS) return false;
      characters += size;
      return true;
    });
}

/** Sem verbo no trecho, vale o período; no emprego atual, a tarefa pode já ter acabado. */
function tenseToWrite(
  tense: Tense | null,
  period: Tense | null,
): RewriteRequest['tempo'] {
  if (tense) return tense === 'present' ? 'presente' : 'passado';
  return period === 'present' ? 'presente ou passado' : 'passado';
}

/** De cada trecho, se o emprego ou projeto dele é atual ou já terminou. */
function periodsOf(sections: StoredSection[]): Map<string, Tense | null> {
  return new Map(
    sections.flatMap(({ entries }) =>
      entries.flatMap(({ period, items }) =>
        items.map(({ itemId }) => [itemId, periodTense(period)] as const),
      ),
    ),
  );
}

function itemsOf(sections: StoredSection[], type: string): Set<string> {
  return new Set(
    sections
      .filter((section) => section.type === type)
      .flatMap(({ entries }) => entries.flatMap(({ items }) => items))
      .map(({ itemId }) => itemId),
  );
}
