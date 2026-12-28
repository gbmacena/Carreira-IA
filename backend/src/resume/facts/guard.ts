import { jobNamesNotIn, namesNotIn } from './names';
import { findChanges, findNumbers, NumberFact } from './numbers';
import { hasRoot, plain, plainWords } from './plain-text';

/** Por que a sugestão da IA foi recusada. A tela traduz cada um. */
export type GuardRule =
  | 'NUMBER'
  | 'HEDGE'
  | 'QUANTITY'
  | 'NAME'
  | 'ROLE'
  | 'RESULT'
  | 'PRAISE'
  | 'MISSING'
  | 'OFF_TOPIC'
  | 'LENGTH';

export interface GuardSource {
  original: string;
  /** Resposta da pessoa à pergunta deste trecho. */
  answer?: string | null;
  /** Cabeçalho do emprego ou projeto: vale só para nomes. */
  head?: string;
  /** No perfil, que resume a carreira, vale o currículo inteiro. */
  wholeResume?: string;
  job?: string | null;
  /** Palavras da vaga que não estão no currículo. */
  missingKeywords?: string[];
}

const LEADERSHIP = (
  'lider lead coorden gerenci gestor chef supervision mentor dirig arquitet ' +
  'fundei fundad idealiz comand encarreg responsa'
).split(' ');
const EXACT_LEADERSHIP = /\b(?:geri|geria|gerir|gerindo)\b/;
const HELP = 'ajud particip apoi auxili colabor contribu suporte'.split(' ');
const ATTENDED =
  /treinament|curso|event|palestra|congresso|workshop|capacitac|seminario|reuni/;
const TEAM = 'equipe time junto grupo'.split(' ');
const WE_DID = /[aei]mos$/;
const NOT_A_VERB =
  /^(?:ultimos|minimos|maximos|proximos|mesmos|termos|ramos|extremos|otimos|supremos|animos)$/;

// Dentro da mesma família, trocar a palavra não muda o que a pessoa afirmou.
const DOWN = 'reduz reduc diminu cort baix caiu cair queda encurt';
const UP = 'aument elev cresc ampli subi';
const RESULTS = [
  DOWN,
  UP,
  'melhor aprimor aperfeic',
  'otimiz',
  'aceler agiliz',
  'econom',
  'garant assegur',
  'evit elimin preven',
  'permit possibilit viabiliz',
  'facilit simplific',
  'resultand proporcion',
].map((family) => family.split(' '));

const VAGUE_AMOUNTS: [root: string, same?: Partial<NumberFact>][] = [
  ['dobr', { value: 2, unit: 'x' }],
  ['duplic', { value: 2, unit: 'x' }],
  ['triplic', { value: 3, unit: 'x' }],
  ['dezenas'],
  ['centenas'],
  ['milhares'],
  ['milhoes'],
  ['inumer'],
];
const FREQUENCIES = [
  ['diari', 'dia'],
  ['semanal', 'semana'],
  ['mensa', 'mes'],
  ['anua', 'ano'],
];

const PRAISE = (
  'escalav escalab robust inovad excelen sucesso significativ expressiv impact eficien eficaz ' +
  'especialista expert senior proativ complex critic estrategic referencia premiad fluen avancad ' +
  'vasta notav excepcion responsiv intuitiv'
).split(' ');
const PRAISE_PHRASES =
  /\b(?:alt[ao] (?:performance|desempenho|qualidade|volume|demanda|disponibilidade|padrao|nivel)|(?:grande|larga) escala|grande volume|amplo conhecimento|ampla experiencia|solid[ao] (?:experiencia|conhecimento)s?)\b/g;

// Frase de currículo começa por verbo ou substantivo comum. Fora disso, a
// maiúscula do começo pode estar escondendo o nome de uma empresa.
const COMMON_START =
  /(?:ei|i|ou|ava|ia|o|mento|cao|sao|vel|das?|dos|ndo|dor|dora|gem|ista|ente|mos)$|^(?:fiz|trouxe|tive|estive|pude|com|em|para|por|como|a|as|os|na|nas|nos|uma|equipe)$/;

const MIN_COMMON_WORDS = 0.3;
const root = (word: string) => word.slice(0, 4);
const bigWords = (text: string) =>
  new Set(
    plainWords(text)
      .filter((word) => /^[a-z]{4,}/.test(word))
      .map(root),
  );

/** "Não usei Docker, só Redis" afirma só o Redis. */
function affirmed(answer: string): string {
  return answer
    .split(/[.;!?\n]+\s*|,\s+|\s+mas\s+/)
    .filter(
      (part) => !/\b(?:nao|nunca|nenhum|nenhuma|sem|nem)\b/.test(plain(part)),
    )
    .join('. ');
}

const sameNumber = (a: NumberFact) => (b: NumberFact) =>
  a.value === b.value && a.unit === b.unit;

/**
 * Confere se a frase da IA só diz o que a pessoa disse. Devolve a primeira
 * regra quebrada, ou null. Não pega fato novo em palavras comuns ("para a
 * diretoria"): por isso cada frase ainda passa pela pessoa.
 */
export function findInvention(
  text: string,
  source: GuardSource,
): GuardRule | null {
  const answer = affirmed(source.answer ?? '');
  const facts = [source.original, answer, source.wholeResume]
    .filter(Boolean)
    .join('\n');
  const names = [facts, source.head].filter(Boolean).join('\n');

  const checks: [GuardRule, () => boolean][] = [
    ['LENGTH', () => text.length > 2 * (source.original + answer).length + 60],
    ['NUMBER', () => hasNewNumber(facts, text)],
    ['HEDGE', () => lostHedge(facts, text)],
    ['QUANTITY', () => hasVagueAmount(facts, text)],
    ['NAME', () => hasNewName(names, text, source)],
    ['ROLE', () => raisesRole(source.original, answer, facts, text)],
    ['RESULT', () => hasNewResult(facts, text)],
    ['PRAISE', () => hasPraise(facts, text)],
    ['MISSING', () => losesFact(source.original, text)],
    ['OFF_TOPIC', () => isOffTopic(names, text)],
  ];
  return checks.find(([, isBroken]) => isBroken())?.[0] ?? null;
}

function hasNewNumber(facts: string, text: string): boolean {
  const known = findNumbers(facts);
  return findNumbers(text).some((number) => !known.some(sameNumber(number)));
}

/** "Até 80%" não pode virar 80%. */
function lostHedge(facts: string, text: string): boolean {
  const known = findNumbers(facts);
  return findNumbers(text)
    .filter((number) => !number.hedged)
    .some((number) => {
      const same = known.filter(sameNumber(number));
      return same.length > 0 && same.every(({ hedged }) => hedged);
    });
}

function hasVagueAmount(facts: string, text: string): boolean {
  const words = plainWords(text);
  const known = plainWords(facts);
  const numbers = findNumbers(facts);
  const isNew = (word: string) => hasRoot(words, word) && !hasRoot(known, word);

  return (
    VAGUE_AMOUNTS.some(
      ([word, same]) =>
        isNew(word) && !(same && numbers.some(sameNumber(same as NumberFact))),
    ) ||
    FREQUENCIES.some(
      ([word, unit]) =>
        isNew(word) &&
        !known.some(
          (other) => other.replace(/e?s$/, '') === unit.replace(/s$/, ''),
        ),
    )
  );
}

function hasNewName(
  names: string,
  text: string,
  { job, missingKeywords = [] }: GuardSource,
): boolean {
  if (/@|https?:|www\.|\[/.test(text)) return true;
  if (namesNotIn(names, text).length) return true;
  if (jobNamesNotIn(names, text, job).length) return true;

  const simple = ` ${plainWords(text).join(' ')} `;
  const known = ` ${plainWords(names).join(' ')} `;
  const usesKeyword = missingKeywords
    .map((keyword) => ` ${plainWords(keyword).join(' ')} `)
    .some(
      (keyword) =>
        keyword.trim() && simple.includes(keyword) && !known.includes(keyword),
    );
  if (usesKeyword) return true;

  return text.split(/(?<=[.!?:])\s+/).some((sentence) => {
    const [first] = plainWords(sentence);
    return first && !COMMON_START.test(first) && !known.includes(` ${first} `);
  });
}

function raisesRole(
  original: string,
  answer: string,
  facts: string,
  text: string,
): boolean {
  const words = plainWords(text);
  const known = plainWords(facts);
  if (LEADERSHIP.some((lead) => hasRoot(words, lead) && !hasRoot(known, lead)))
    return true;
  if (
    EXACT_LEADERSHIP.test(plain(text)) &&
    !EXACT_LEADERSHIP.test(plain(facts))
  )
    return true;

  // Se a pessoa contou o papel dela na resposta, vale o que ela contou.
  const told = plainWords(answer);
  if (
    LEADERSHIP.concat('sozinh', 'fui', 'fiz').some((word) =>
      hasRoot(told, word),
    )
  )
    return false;

  const before = plainWords(original);
  const has = (roots: string[]) => roots.some((word) => hasRoot(words, word));
  const helped =
    HELP.some((word) => hasRoot(before, word)) &&
    !ATTENDED.test(plain(original));
  if (helped && !has(HELP)) return true;

  const isWe = (word: string) => WE_DID.test(word) && !NOT_A_VERB.test(word);
  return before.some(isWe) && !words.some(isWe) && !has([...HELP, ...TEAM]);
}

function hasNewResult(facts: string, text: string): boolean {
  const words = plainWords(text);
  const known = plainWords(facts);
  // "Passou de 3 dias para 1" já conta a redução, sem usar a palavra.
  const changes = findChanges(facts);
  const isShown = (family: string[]) =>
    (changes.includes('down') && family.join(' ') === DOWN) ||
    (changes.includes('up') && family.join(' ') === UP);

  return RESULTS.some(
    (family) =>
      family.some((word) => hasRoot(words, word)) &&
      !family.some((word) => hasRoot(known, word)) &&
      !isShown(family),
  );
}

function hasPraise(facts: string, text: string): boolean {
  const words = plainWords(text);
  const known = plainWords(facts);
  const simple = plain(facts);
  return (
    PRAISE.some((word) => hasRoot(words, word) && !hasRoot(known, word)) ||
    (plain(text).match(PRAISE_PHRASES) ?? []).some(
      (phrase) => !simple.includes(phrase),
    )
  );
}

/** Número ou nome do original que não está na frase nova. */
function losesFact(original: string, text: string): boolean {
  const kept = findNumbers(text);
  return (
    findNumbers(original).some((number) => !kept.some(sameNumber(number))) ||
    namesNotIn(text, original).length > 0
  );
}

/** Frase sobre outra coisa, como a que obedece a um pedido dentro do PDF. */
function isOffTopic(names: string, text: string): boolean {
  const words = [...bigWords(text)];
  const known = bigWords(names);
  const common = words.filter((word) => known.has(word)).length;
  return words.length > 2 && common / words.length < MIN_COMMON_WORDS;
}

/** Pedaços para o negrito: até dois, e só se estiverem mesmo na frase. */
export function checkStrong(text: string, strong: unknown): string[] {
  if (!Array.isArray(strong)) return [];
  return [...new Set(strong)]
    .filter(
      (part) =>
        typeof part === 'string' &&
        part.trim().length > 1 &&
        part.length < text.length * 0.6 &&
        text.includes(part),
    )
    .slice(0, 2);
}
