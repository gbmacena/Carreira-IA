import { plain } from './plain-text';

const count = (words: string, first: number, step = 1) =>
  words
    .split(' ')
    .map((word, index): [string, number] => [word, first + index * step]);

const ONES = new Map<string, number>([
  ...count('um dois tres quatro cinco seis sete oito nove', 1),
  ['uma', 1],
  ['duas', 2],
]);
const TEENS = new Map<string, number>([
  ...count(
    'dez onze doze treze quatorze quinze dezesseis dezessete dezoito dezenove',
    10,
  ),
  ['catorze', 14],
]);
const TENS = new Map(
  count(
    'vinte trinta quarenta cinquenta sessenta setenta oitenta noventa',
    20,
    10,
  ),
);
/** "Duzent", "trezent"...: o fim muda com o gênero. */
const HUNDREDS = new Map(
  count(
    'duzent trezent quatrocent quinhent seiscent setecent oitocent novecent',
    200,
    100,
  ).flatMap(([root, value]): [string, number][] => [
    [`${root}os`, value],
    [`${root}as`, value],
  ]),
);
HUNDREDS.set('cem', 100).set('cento', 100);

const THOUSANDS: Record<string, number> = {
  mil: 1e3,
  milhao: 1e6,
  milhoes: 1e6,
  bilhao: 1e9,
  bilhoes: 1e9,
};
/** Só com "um" ou outro número antes. Sozinho no plural é quantidade vaga. */
const GROUPS: Record<string, number> = {
  par: 2,
  pares: 2,
  dezena: 10,
  dezenas: 10,
  duzia: 12,
  duzias: 12,
  centena: 100,
  centenas: 100,
  milhar: 1000,
  milhares: 1000,
};
const PARTS: Record<string, number> = {
  meio: 2,
  metade: 2,
  terco: 3,
  tercos: 3,
  quarto: 4,
  quartos: 4,
  quinto: 5,
  quintos: 5,
  decimo: 10,
  decimos: 10,
};

const ANY = [ONES, TEENS, TENS, HUNDREDS]
  .flatMap((words) => [...words.keys()])
  .concat(Object.keys(THOUSANDS))
  .join('|');
const RUN = new RegExp(
  `(?<![a-z0-9]|\\d )(?:${ANY})(?:(?: e | )(?:${ANY}))*(?![a-z0-9])`,
  'g',
);

/** "Duas mil e quinhentas" → 2500. "Três e quatro" são dois números. */
function readRun(run: string): string {
  const numbers: number[] = [];
  let total = 0;
  let group = 0;
  /** O que ainda cabe depois da última palavra: "vinte" aceita de 1 a 9. */
  let room = Infinity;
  let isOpen = false;
  const close = () => {
    if (isOpen) numbers.push(total + group);
    total = group = 0;
    room = Infinity;
    isOpen = false;
  };

  for (const word of run.split(/ e | /)) {
    const big = THOUSANDS[word];
    if (big) {
      if (isOpen && total && total % (big * 1000)) close();
      total += (group || 1) * big;
      group = 0;
      room = big;
    } else {
      const value =
        ONES.get(word) ??
        TEENS.get(word) ??
        TENS.get(word) ??
        HUNDREDS.get(word);
      if (value >= room) close();
      group += value;
      room = HUNDREDS.has(word) ? 100 : TENS.has(word) ? 10 : 1;
    }
    isOpen = true;
  }
  close();
  return numbers.join(' e ');
}

const COUNTABLE =
  'dia|semana|mes|ano|hora|minuto|segundo|milhao|bilhao|vez|real';

/** Troca o número por extenso pelo mesmo número em dígitos. */
export function spellAsDigits(text: string): string {
  return (
    plain(text)
      .replace(/\bmei[ao] (hora|duzia|milhao|ano)\b/g, (_, what) =>
        what === 'duzia' ? '6' : `0,5 ${what}`,
      )
      .replace(/\b(?:pela |a )?metade\b/g, '50%')
      // 1/3 é a mesma parte que "um terço".
      .replace(/(?<![\d/])([1-9])\/([2-5]|10)(?![\d/])/g, (whole, a, b) =>
        +a < +b
          ? `${Math.round((a * 1000) / b) / 10}%`.replace('.', ',')
          : whole,
      )
      // "Um" sozinho quase sempre é artigo: "um sistema", "uma loja".
      .replace(RUN, (run) => {
        const digits = readRun(run);
        return /^uma?$/.test(run) ? run : digits;
      })
      .replace(new RegExp(`\\buma? (?=(?:${COUNTABLE})\\b)`, 'g'), '1 ')
      .replace(
        new RegExp(`\\b(uma?|\\d+) (${Object.keys(GROUPS).join('|')})\\b`, 'g'),
        (_, times, group) => String((parseInt(times) || 1) * GROUPS[group]),
      )
      // "Um quarto do tempo" é 25%. "Um quarto de hotel" não é número.
      .replace(
        new RegExp(
          `\\b(uma?|\\d) (${Object.keys(PARTS).join('|')})(?= d[aeo]s? | [ao]s? (?!cada)|[.,;]|$)(?! de (?:hotel|hospede|casal|solteiro))`,
          'g',
        ),
        (_, times, part) =>
          `${Math.round(((parseInt(times) || 1) * 1000) / PARTS[part]) / 10}%`.replace(
            '.',
            ',',
          ),
      )
      .replace(/\b(\d+) ([a-z]+) e mei[ao]\b/g, '$1,5 $2')
  );
}
