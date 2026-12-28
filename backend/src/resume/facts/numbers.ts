import { plain } from './plain-text';

export interface NumberFact {
  value: number;
  /** '%', 'R$', 'dia'... ou vazio quando não dá para saber. */
  unit: string;
  /** "Até 80%", "cerca de 40": não pode virar número exato. */
  hedged: boolean;
}

const WORDS: Record<string, number> = {
  dois: 2,
  duas: 2,
  tres: 3,
  quatro: 4,
  cinco: 5,
  seis: 6,
  sete: 7,
  oito: 8,
  nove: 9,
  dez: 10,
  onze: 11,
  doze: 12,
  treze: 13,
  quatorze: 14,
  catorze: 14,
  quinze: 15,
  dezesseis: 16,
  dezessete: 17,
  dezoito: 18,
  dezenove: 19,
  vinte: 20,
  trinta: 30,
  quarenta: 40,
  cinquenta: 50,
  sessenta: 60,
  setenta: 70,
  oitenta: 80,
  noventa: 90,
  cem: 100,
  cento: 100,
  duzentos: 200,
  duzentas: 200,
  trezentos: 300,
  trezentas: 300,
  quatrocentos: 400,
  quatrocentas: 400,
  quinhentos: 500,
  quinhentas: 500,
};
const MULTIPLIERS: Record<string, number> = {
  mil: 1e3,
  k: 1e3,
  milhao: 1e6,
  milhoes: 1e6,
  mi: 1e6,
};
const UNITS: [RegExp, string][] = [
  [/^(?:%|por cento)/, '%'],
  [/^(?:ms|milissegundos?)\b/, 'ms'],
  [/^(?:s|segundos?)\b/, 's'],
  [/^(?:min|minutos?)\b/, 'min'],
  [/^(?:h|horas?)\b/, 'h'],
  [/^dias?\b/, 'dia'],
  [/^semanas?\b/, 'semana'],
  [/^mes(?:es)?\b/, 'mes'],
  [/^anos?\b/, 'ano'],
  [/^(?:x|vezes)\b/, 'x'],
  [/^(?:reais|real)\b/, 'R$'],
];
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

const HEDGE =
  /\b(?:ate|uns|umas|cerca de|quase|mais de|menos de|aproximadamente|em torno de|por volta de|em media)\s+(?:r\$\s*)?$/;
const TENS = 'vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa';
const ONES = 'um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove';
// Não conta dígito no meio de um nome: 2FA, NR-32, S3, React 18.2.0.
const NUMBER =
  /(r\$\s*)?(?<![a-z0-9+#.\-/])(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)(?!\.?\d)(?![a-z]*\d)/g;

/** Por extenso vira dígito, para "três times" e "3 times" serem iguais. */
function spellAsDigits(text: string): string {
  return plain(text)
    .replace(/\b(?:pela |a )?metade\b/g, '50%')
    .replace(new RegExp(`\\b(${TENS}) e (${ONES})\\b`, 'g'), (_, ten, one) =>
      String(WORDS[ten] + (/^uma?$/.test(one) ? 1 : WORDS[one])),
    )
    .replace(
      /\b(?:um|uma) (?=(?:dia|semana|mes|ano|hora|minuto|milhao)\b)/g,
      '1 ',
    )
    .replace(/[a-z]+/g, (word) => String(WORDS[word] ?? word));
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

    const multiplier = rest.match(/^(mil|k|milhao|milhoes|mi)\b/);
    if (multiplier) {
      value *= MULTIPLIERS[multiplier[1]];
      rest = rest.slice(multiplier[0].length).trimStart().replace(/^de /, '');
    }
    const unit = UNITS.find(([pattern]) => pattern.test(rest))?.[1];
    const isPartOfName =
      /^[a-z]/.test(source.slice(end)) && !unit && !multiplier;
    if (isPartOfName) continue;

    found.push({
      value,
      unit: currency ? 'R$' : (unit ?? ''),
      hedged: HEDGE.test(source.slice(0, match.index)),
      start: match.index,
      end,
    });
  }
  return found;
}

export const findNumbers = (text: string): NumberFact[] =>
  place(spellAsDigits(text)).map(({ value, unit, hedged }) => ({
    value,
    unit,
    hedged,
  }));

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

/** "De 4,2 segundos para 600 ms" é uma queda: diz para onde o número foi. */
export function findChanges(text: string): ('down' | 'up')[] {
  const source = spellAsDigits(text);
  const numbers = place(source);
  return numbers.slice(1).flatMap((to, index) => {
    const from = numbers[index];
    const between = source.slice(from.end, to.start);
    const unit = from.unit || to.unit;
    const comparable =
      unit === to.unit || (unit in SECONDS && to.unit in SECONDS);
    if (!comparable || !/^[^.;]{0,20}\bpara (?:r\$ ?)?$/.test(between))
      return [];

    const difference =
      to.value * (SECONDS[to.unit] ?? 1) - from.value * (SECONDS[unit] ?? 1);
    return difference ? [difference < 0 ? 'down' : 'up'] : [];
  });
}

export const isYear = ({ value, unit }: NumberFact): boolean =>
  !unit && Number.isInteger(value) && value >= 1950 && value <= 2100;
