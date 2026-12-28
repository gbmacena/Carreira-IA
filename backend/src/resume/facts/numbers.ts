import { spellAsDigits } from './number-words';

/** "Até 80", "mais de 40", "cerca de 30": não é o número exato. */
export type Hedge = 'max' | 'min' | 'about' | '';

export interface NumberFact {
  value: number;
  /** '%', 'R$', 'dia'... ou vazio quando não dá para saber. */
  unit: string;
  hedge: Hedge;
  /** O que está sendo contado: "40 clientes" → "client". */
  counts: string;
}

const MULTIPLIERS: Record<string, number> = {
  mil: 1e3,
  k: 1e3,
  milhao: 1e6,
  milhoes: 1e6,
  mi: 1e6,
  bilhao: 1e9,
  bilhoes: 1e9,
  bi: 1e9,
};
const UNITS: [RegExp, string][] = [
  [/^(?:%|por cento)/, '%'],
  [/^(?:ms|milissegundos?)\b/, 'ms'],
  [/^(?:s|seg|segundos?)\b/, 's'],
  [/^(?:min|mins|minutos?)\b/, 'min'],
  [/^(?:h|hs|hrs?|horas?)\b/, 'h'],
  [/^dias?\b/, 'dia'],
  [/^semanas?\b/, 'semana'],
  [/^mes(?:es)?\b/, 'mes'],
  [/^anos?\b/, 'ano'],
  [/^(?:x|vezes)\b/, 'x'],
  [/^(?:reais|real)\b/, 'R$'],
  [/^(?:kb|mb|gb|tb)\b/, 'dados'],
  [/^(?:kg|quilos?)\b/, 'kg'],
  [/^(?:km|quilometros?)\b/, 'km'],
  [/^(?:m2|metros quadrados)\b/, 'm2'],
  [/^(?:l|litros?)\b/, 'l'],
];
/** "600ms", "16GB": número com unidade colada, e não nome de produto. */
export const isMeasure = (word: string): boolean =>
  /^\+?\d+(?:[.,]\d+)*(?:%|x|k|h|s|l|mi|ms|min|mins|seg|hs|hrs?|kb|mb|gb|tb|kg|km|m2|mil)\+?$/i.test(
    word,
  );
export const TIME_UNITS = [
  'ms',
  's',
  'min',
  'h',
  'dia',
  'semana',
  'mes',
  'ano',
];

const HEDGES: [Hedge, RegExp][] = [
  [
    'min',
    /(?:\b(?:mais de|acima de|superior(?:es)? a|(?:no|ao) minimo|pelo menos|a partir de)\s+(?:r\$\s*)?|\+\s?)$/,
  ],
  [
    'max',
    /\b(?:(?<!\bde (?:r\$ ?)?\d\S* (?:\S+ )?)ate|quase|menos de|abaixo de|inferior(?:es)? a|no maximo)\s+(?:r\$\s*)?$/,
  ],
  [
    'about',
    /(?:\b(?:uns|umas|cerca de|aproximadamente|em torno de|por volta de|em media|media de)\s+(?:r\$\s*)?|~\s?)$/,
  ],
];
// Não conta dígito no meio de um nome: 2FA, NR-32, S3, C++11, React 18.2.0.
const NUMBER =
  /(r\$\s*)?(?<![a-z0-9#.\-/]|[a-z+]\+)(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)(?!\.?\d)(?![a-z]*\d(?<!m2))/g;

const MONTHS = 'jan fev mar abr mai jun jul ago set out nov dez'.split(' ');
// 03/2023, março de 2023, mar. 2023, março/2023.
const DATE = new RegExp(
  `\\b(?:(0?[1-9]|1[0-2])/|(${MONTHS.join('|')})[a-z]*\\.?(?:/| de | ))((?:19|20)\\d{2})\\b`,
  'g',
);

const NOT_COUNTED =
  /^(?:de|do|da|dos|das|e|a|o|as|os|em|no|na|nos|nas|por|para|com|ou|ate|ao|aos|que|novos?|novas?|outr[oa]s?|mais|cada|pra|agora|hoje|antes|depois)$/;
/** Primeira palavra com conteúdo logo depois do número, ou de "quantos". */
export function countedAfter(rest: string): string {
  const [near] = rest.split(/[.,;:!?()\n]/);
  const [words] = near.split(/\d/);
  const word = words
    .trim()
    .split(/\s+/)
    .slice(0, 3)
    .find((other) => /^[a-z]{3,}$/.test(other) && !NOT_COUNTED.test(other));
  return (word ?? '').slice(0, 6).replace(/s$/, '');
}

interface Placed extends NumberFact {
  start: number;
  end: number;
}

function place(source: string): Placed[] {
  const found: Placed[] = [];
  for (const match of source.matchAll(NUMBER)) {
    const [whole, currency, digits] = match;
    const end = match.index + whole.length;
    let rest = source.slice(end).trimStart();
    let value = /\.\d{3}/.test(digits)
      ? Number(digits.replace(/\./g, '').replace(',', '.'))
      : Number(digits.replace(',', '.'));

    const multiplier = rest.match(
      /^(mil|k|milhao|milhoes|mi|bilhao|bilhoes|bi)\b/,
    );
    if (multiplier) {
      value *= MULTIPLIERS[multiplier[1]];
      rest = rest.slice(multiplier[0].length).trimStart().replace(/^de /, '');
    }
    const isAtLeast = /^\+/.test(rest);
    if (isAtLeast) rest = rest.slice(1).trimStart();
    const found_unit = UNITS.find(([pattern]) => pattern.test(rest));
    const unit = found_unit?.[1];
    const isPartOfName =
      /^[a-z]/.test(source.slice(end)) && !unit && !multiplier;
    if (isPartOfName) continue;

    const before = source.slice(0, match.index);
    found.push({
      value,
      unit: currency ? 'R$' : (unit ?? ''),
      hedge: isAtLeast
        ? 'min'
        : (HEDGES.find(([, pattern]) => pattern.test(before))?.[0] ?? ''),
      counts: countedAfter(found_unit ? rest.replace(found_unit[0], '') : rest),
      start: match.index,
      end,
    });
  }
  return shareUnits(source, found);
}

/** "De 10 para 4 minutos" e "10 minutos, agora 4": os dois são minutos. */
function shareUnits(source: string, numbers: Placed[]): Placed[] {
  const shared = numbers.map((number) => ({ ...number }));
  for (let index = 1; index < shared.length; index++) {
    const [from, to] = [shared[index - 1], shared[index]];
    if (!isChange(source.slice(from.end, to.start))) continue;
    if (!from.unit && !from.counts) {
      from.unit = to.unit;
      from.counts = to.counts;
    }
    if (!to.unit && !to.counts) {
      to.unit = from.unit;
      to.counts = from.counts;
    }
  }
  return shared;
}

const isChange = (between: string): boolean =>
  /^(?:[^.;]{0,30}\b(?:para|pra|agora|hoje|depois|virou|virar(?:am)?|ficou em|caiu a|passou a)|\s*(?:a|ate))\s+(?:(?:so|apenas|cerca de|uns|ate)\s+)?(?:r\$ ?)?$/.test(
    between,
  );

export function findNumbers(text: string): NumberFact[] {
  const dates: NumberFact[] = [];
  const undated = spellAsDigits(text).replace(DATE, (_, digits, name, year) => {
    const month = digits ? Number(digits) : MONTHS.indexOf(name) + 1;
    const value = Number(year);
    const fact = { hedge: '' as const, counts: '' };
    dates.push(
      { ...fact, value: value * 100 + month, unit: 'data' },
      { ...fact, value, unit: '' },
    );
    return ' ';
  });
  const numbers = place(undated).map(({ value, unit, hedge, counts }) => ({
    value,
    unit,
    hedge,
    counts,
  }));
  return [...dates, ...numbers];
}

const SECONDS: Record<string, number> = {
  ms: 0.001,
  s: 1,
  min: 60,
  h: 3600,
  dia: 86400,
  semana: 604800,
  mes: 2.6e6,
  ano: 3.15e7,
};

export interface Change {
  direction: 'down' | 'up';
  from: number;
  to: number;
}

/** "De 4,2 segundos para 600 ms" é uma queda: diz para onde o número foi. */
export function findChanges(text: string): Change[] {
  const source = spellAsDigits(text);
  const numbers = place(source);
  return numbers.slice(1).flatMap((to, index): Change[] => {
    const from = numbers[index];
    const unit = from.unit || to.unit;
    const comparable =
      unit === to.unit || (unit in SECONDS && to.unit in SECONDS);
    const isOtherThing = from.counts && to.counts && from.counts !== to.counts;
    if (
      !comparable ||
      isOtherThing ||
      !isChange(source.slice(from.end, to.start))
    )
      return [];

    const difference =
      to.value * (SECONDS[to.unit] ?? 1) - from.value * (SECONDS[unit] ?? 1);
    if (!difference) return [];
    return [
      {
        direction: difference < 0 ? 'down' : 'up',
        from: from.value,
        to: to.value,
      },
    ];
  });
}

export const isYear = ({ value, unit }: NumberFact): boolean =>
  !unit && Number.isInteger(value) && value >= 1950 && value <= 2100;
