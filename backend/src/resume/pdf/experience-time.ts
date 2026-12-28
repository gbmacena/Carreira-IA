import { ResumeSection } from '../resume-content';

const MONTHS = 'jan fev mar abr mai jun jul ago set out nov dez'.split(' ');
const DATE =
  /(?:(\p{L}{3})\p{L}*\.?(?:\s+de)?[\s/]+|(\d{1,2})\/)?((?:19|20)\d{2})/giu;
const TODAY = /atual|presente|hoje|momento|current|present/i;

/** Emprego atual, encerrado, ou null quando o período não diz. */
export function periodTense(
  period: string | null | undefined,
  now = new Date(),
): 'present' | 'past' | null {
  if (!period) return null;
  if (TODAY.test(period) || /desde/i.test(period)) return 'present';
  const years = [...period.matchAll(DATE)].map(([, , , year]) => Number(year));
  if (years.length > 1) return 'past';
  return years.length && years[0] < now.getFullYear() ? 'past' : null;
}

/**
 * Tempo de trabalho somado, em meses. Período que não dá para entender conta
 * como carreira longa: na dúvida, a experiência vem primeiro.
 */
export function experienceMonths(
  sections: ResumeSection<unknown>[],
  now = new Date(),
): number {
  let total = 0;
  for (const { period } of sections.flatMap(({ entries }) => entries)) {
    const dates = [...(period ?? '').matchAll(DATE)].map(monthNumber);
    const [start, end] = TODAY.test(period ?? '')
      ? [dates[0], now.getFullYear() * 12 + now.getMonth()]
      : dates;
    if (start === undefined || end === undefined) return Infinity;
    total += Math.max(1, end - start + 1);
  }
  return total;
}

function monthNumber([, name, number, year]: RegExpMatchArray): number {
  const month = name
    ? MONTHS.indexOf(name.toLowerCase())
    : Number(number ?? 1) - 1;
  return Number(year) * 12 + Math.max(0, month);
}
