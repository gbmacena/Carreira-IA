import { jobToolsNotIn, namesNotIn, usesMissingKeyword } from './names';
import { findChanges, findNumbers, NumberFact } from './numbers';
import { hasRoot, plain, plainWords } from './plain-text';
import { dropsLetter } from './spelling';
import { changesTense, Tense } from './tense';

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
  | 'TENSE'
  | 'SPELLING'
  | 'LENGTH';

export interface GuardSource {
  original: string;
  /** Resposta da pessoa à pergunta deste trecho. */
  answer?: string | null;
  /** Cabeçalho do emprego ou projeto: vale para nomes e para o cargo. */
  head?: string;
  /** No perfil, que resume a carreira, vale o currículo inteiro. */
  wholeResume?: string;
  /** Emprego atual pede presente; encerrado, passado. Null se não dá para saber. */
  period?: Tense | null;
  job?: string | null;
  /** Palavras da vaga que não estão no currículo. */
  missingKeywords?: string[];
}

/** Comandar gente: quem já disse uma dessas pode usar outra. */
const LEADS =
  /^(?:lider|lead|coorden|gerenci|gerent|gest(?:ao|or)|geri[aur]?$|gerindo|chef|supervis|comand|encarreg)/;
/** Estas não se trocam: cada uma afirma uma coisa diferente. */
const ROLES = 'mentor dirig arquitet fundei fundad idealiz responsa'.split(' ');
// "Relatórios para o coordenador": quem mandava era outra pessoa.
const SOMEONE_ELSE =
  /\b(?:a[os]?|d[ao]s?|pel[ao]s?|com|para|pra|junto)(?: [ao]s?| um| uma| meus?| minhas?)? (?:lider|coordenador|gerente|gestor|chefe|supervisor|diretor|encarregad)[a-z]*/g;
const HELP = 'ajud particip apoi auxili colabor contribu'.split(' ');
const NOT_HELP = /^(?:colaborador|participante|contribuinte)/;
// "Suporte a usuários" é o trabalho. "Suporte à implantação" é ajuda.
const SUPPORT =
  /\bsuporte (?:a|ao|aos|as|na|no|nas|nos|em|para) (?:[a-z]+ )?(?:equipe|time|projeto|[a-z]+(?:cao|coes|mento|mentos|agem))\b/;

/** Cargos. Na mesma linha, um pode virar o outro. */
const JOBS = [
  /^(?:desenvolvedora?|programadora?|dev)$/,
  /^engenheir[oa]$/,
  /^analista$/,
  /^cientista$/,
  /^consultora?$/,
  /^enfermeir[oa]$/,
  /^medic[oa]$/,
  /^advogad[oa]$/,
  /^cozinheir[oa]$/,
  /^diretora?$/,
];
// "Equipe médica" e "médico de plantão que atendi" não dizem o cargo da pessoa.
const AS_JOB =
  /(?:^|\b(?:como|de|fui|era|sou|cargo|funcao)(?: um| uma| [ao])? )(?:[a-z]+ )?$/;
/** Quem começou assim não pode perder a palavra pelo caminho. */
const STARTING =
  /\b(?:estagi\w+|aprendiz|trainee|ajudante|assistente|auxiliar|tecnic[oa] (?:de|em))\b/g;
const LEVEL =
  /\b(?:desenvolvedora?|programadora?|dev|analista|engenheir[oa]|designer|arquitet[oa]|consultora?|tecnic[oa])(?: [a-z-]+){0,2}? (plen[oa]|senior|principal|chefe|master|staff|especialista)\b/;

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
  ['tripl', { value: 3, unit: 'x' }],
  ['quadrupl', { value: 4, unit: 'x' }],
  ['quintupl', { value: 5, unit: 'x' }],
  ['dezenas'],
  ['duzias'],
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

/** "Por mês" não vira "por semana". */
const RATE = /(?:\b(?:por|ao|cada|a cada)|\/) ?(hora|dia|semana|mes|ano)\b/g;
const SAME_RATE: Record<string, RegExp> = {
  hora: /\bhoras?\b/,
  dia: /\bdias?\b|\bdiari/,
  semana: /\bseman/,
  mes: /\bmes(?:es)?\b|\bmensa/,
  ano: /\banos?\b|\banua/,
};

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
  /(?:ei|i|ive|ou|ava|ia|o|mento|cao|sao|vel|das?|dos|ndo|dor|dora|gem|ista|ente|mos)$|^(?:fiz|trouxe|tive|estive|pude|com|em|para|por|como|a|as|os|na|nas|nos|uma|equipe)$/;

const MIN_COMMON_WORDS = 0.3;
const root = (word: string) => word.slice(0, 4);
const bigWords = (text: string) =>
  new Set(
    plainWords(text)
      .filter((word) => /^[a-z]{4,}/.test(word))
      .map(root),
  );

const NEGATION =
  /\b(?:nao|nunca|jamais|nenhum|nenhuma|nem|nada de|so de (?:nome|ouvir)|so ouvi)\b/;
const WISH =
  /\b(?:queria|gostaria|pretendo|quero|planejo|vou aprender|falt(?:a|ou) aprender|estou aprendendo)\b/;
/** Uma negação sem assunto: "Docker? Nem pensar", "Docker, nunca usei". */
const BARE_NEGATION =
  /^(?:(?:nao|nunca|jamais|nem)(?: (?:pensar|usei|uso|mexi|trabalhei|conheco|sei usar|tive|fiz|cheguei a usar))?|de jeito nenhum)$/;

/** "Não usei Docker, só Redis" afirma só o Redis. */
export function affirmed(answer: string): string {
  // Ponto só fecha frase antes de espaço: 4.200 e ASP.NET ficam inteiros.
  const parts = answer
    .split(/([.;!?]+(?=\s|$)|\n+|,(?=\s)|\s+(?:mas|porém)\s+)/)
    .filter((part) => part !== undefined);
  const kept: string[] = [];
  for (let index = 0; index < parts.length; index += 2) {
    const [part] = parts[index]
      .trim()
      .split(/\s+(?=(?:sem|nem)\s)|\s+e\s+(?=n[ãa]o\s)/i);
    const simple = plain(part).trim();
    if (!simple) continue;
    if (BARE_NEGATION.test(simple)) kept.pop();
    else if (/^sem\b/.test(simple)) continue;
    else if (!NEGATION.test(simple) && !WISH.test(simple)) {
      kept.push(part.trim() + (parts[index + 1]?.trim() === ',' ? ',' : '.'));
    }
  }
  return kept.join(' ');
}

const sameNumber = (a: NumberFact) => (b: NumberFact) =>
  a.value === b.value && a.unit === b.unit;
/** Dizer "cerca de" de um número exato afirma menos; "mais de", não. */
const sameHedge = (said: NumberFact) => (used: NumberFact) =>
  said.hedge === used.hedge || (used.hedge === 'about' && !said.hedge);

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
    ['HEDGE', () => changesHedge(facts, text)],
    ['NUMBER', () => swapsNumbers(facts, text)],
    ['QUANTITY', () => hasVagueAmount(facts, text)],
    ['NAME', () => hasNewName(names, text, source)],
    ['ROLE', () => raisesRole(source, answer, facts, text)],
    ['RESULT', () => hasNewResult(facts, text)],
    ['PRAISE', () => hasPraise(facts, text)],
    ['MISSING', () => losesFact(source.original, text)],
    ['OFF_TOPIC', () => isOffTopic(names, text)],
    ['TENSE', () => changesTense(source.original, answer, text, source.period)],
    ['SPELLING', () => dropsLetter(names, text)],
  ];
  return checks.find(([, isBroken]) => isBroken())?.[0] ?? null;
}

function hasNewNumber(facts: string, text: string): boolean {
  const known = findNumbers(facts);
  return findNumbers(text).some((number) => !known.some(sameNumber(number)));
}

/** "Até 80%" não vira 80%, e 40 não vira "mais de 40". */
function changesHedge(facts: string, text: string): boolean {
  const known = findNumbers(facts);
  return findNumbers(text).some((number) => {
    const same = known.filter(sameNumber(number));
    return same.length > 0 && !same.some((said) => sameHedge(said)(number));
  });
}

/** "40 clientes em 3 lojas" vira "3 clientes em 40 lojas", ou "de 10 para 4", "de 4 para 10". */
function swapsNumbers(facts: string, text: string): boolean {
  const known = findNumbers(facts);
  const isSwapped = findNumbers(text).some(({ value, unit, counts }) => {
    if (!counts) return false;
    const same = known.filter((said) => said.value === value);
    return (
      same.length > 0 &&
      same.every((said) => said.counts && said.counts !== counts) &&
      known.some(
        (said) =>
          said.unit === unit && said.counts === counts && said.value !== value,
      )
    );
  });
  const changes = findChanges(facts);
  return (
    isSwapped ||
    findChanges(text).some(({ from, to }) =>
      changes.some((said) => said.from === to && said.to === from),
    )
  );
}

function hasVagueAmount(facts: string, text: string): boolean {
  const words = plainWords(text);
  const known = plainWords(facts);
  const numbers = findNumbers(facts);
  const isNew = (word: string) => hasRoot(words, word) && !hasRoot(known, word);

  const simple = plain(facts);
  return (
    [...plain(text).matchAll(RATE)].some(
      ([, unit]) => !SAME_RATE[unit].test(simple),
    ) ||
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
  if (jobToolsNotIn(names, text, job).length) return true;

  if (missingKeywords.some((word) => usesMissingKeyword(names, text, word)))
    return true;

  const known = ` ${plainWords(names).join(' ')} `;
  return text.split(/(?<=[.!?:])\s+/).some((sentence) => {
    const [first] = plainWords(sentence);
    return first && !COMMON_START.test(first) && !known.includes(` ${first} `);
  });
}

function raisesRole(
  { original, head = '' }: GuardSource,
  answer: string,
  facts: string,
  text: string,
): boolean {
  const simple = plain(text);
  const words = plainWords(text);
  const known = plainWords(facts);
  const own = plainWords(plain(facts).replace(SOMEONE_ELSE, ' '));

  const leads = plainWords(simple.replace(SOMEONE_ELSE, ' ')).some((word) =>
    LEADS.test(word),
  );
  if (leads) {
    if (!own.some((word) => LEADS.test(word))) return true;
    // Cuidar do estoque não é comandar a equipe do estoque.
    const isTeam = (list: string[]) =>
      list.some((word) => /^(?:equipes?|times?|pessoas)$/.test(word));
    if (isTeam(words) && !isTeam(known) && !/lider/.test(plain(facts)))
      return true;
  }
  if (ROLES.some((role) => hasRoot(words, role) && !hasRoot(known, role)))
    return true;
  if (changesJob(`${facts}\n${head}`, text)) return true;
  if (hidesStartingJob(original, `${text}\n${head}`)) return true;

  // Se a pessoa contou o papel dela na resposta, vale o que ela contou.
  const told = plainWords(answer);
  if (
    told.some((word) => LEADS.test(word)) ||
    ROLES.concat('sozinh', 'fui', 'fiz').some((word) => hasRoot(told, word))
  )
    return false;

  const helps = (list: string[]) =>
    list.some(
      (word) =>
        HELP.some((other) => word.startsWith(other)) && !NOT_HELP.test(word),
    );
  const before = plainWords(original);
  const helped =
    (helps(before) || SUPPORT.test(plain(original))) &&
    !ATTENDED.test(plain(original));
  if (helped && !helps(words) && !/\bsuporte\b/.test(simple)) return true;

  const isWe = (word: string) => WE_DID.test(word) && !NOT_A_VERB.test(word);
  return (
    before.some(isWe) &&
    !words.some(isWe) &&
    !helps(words) &&
    !TEAM.some((word) => hasRoot(words, word))
  );
}

/** Desenvolvedor que vira engenheiro, estágio que some, "pleno" que aparece. */
function changesJob(facts: string, text: string): boolean {
  const simple = plain(text);
  const said = plain(facts);
  const known = plainWords(facts).map((word) => word.replace(/s$/, ''));
  const isNewJob = [...simple.matchAll(/[a-z]+/g)].some(
    ({ 0: word, index }) => {
      const job = JOBS.find((names) => names.test(word));
      return (
        job &&
        !known.some((other) => job.test(other)) &&
        AS_JOB.test(simple.slice(0, index))
      );
    },
  );
  const level = simple.match(LEVEL)?.[1];
  return (
    isNewJob || (!!level && !new RegExp(`\\b${level.slice(0, -1)}`).test(said))
  );
}

/** "Estagiei no TI" não pode virar só "Trabalhei no TI". */
function hidesStartingJob(original: string, kept: string): boolean {
  const simple = plain(original);
  return [...simple.matchAll(STARTING)].some(
    ({ 0: word, index }) =>
      AS_JOB.test(simple.slice(0, index)) &&
      !plain(kept).includes(word.slice(0, 6)),
  );
}

/** Melhora, queda ou ganho que `facts` não conta. */
export function hasNewResult(facts: string, text: string): boolean {
  const words = plainWords(text);
  const known = plainWords(facts);
  // "Passou de 3 dias para 1" já conta a redução, sem usar a palavra.
  const changes = findChanges(facts);
  const goes = (way: 'down' | 'up') =>
    changes.some(({ direction }) => direction === way);
  const isShown = (family: string[]) =>
    (goes('down') && family.join(' ') === DOWN) ||
    (goes('up') && family.join(' ') === UP);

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
    namesNotIn(text, original, { skipHeadings: true }).length > 0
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
  const simple = text.toLowerCase();
  const parts = strong.flatMap((part) => {
    if (typeof part !== 'string' || part.trim().length < 2) return [];
    // A maiúscula da frase pode ter sido corrigida depois.
    const at = simple.indexOf(part.toLowerCase());
    return at < 0 ? [] : [text.slice(at, at + part.length)];
  });
  return [...new Set(parts)]
    .filter((part) => part.length < text.length * 0.6)
    .slice(0, 2);
}
