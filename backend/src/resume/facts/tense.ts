import { plain } from './plain-text';

export type Tense = 'past' | 'present';

/** Verbo que diz o que a própria pessoa faz ou fez. */
interface OwnVerb {
  root: string;
  tense: Tense;
}

const PAST = new Set(
  'fiz fui era tive tinha pude podia pus trouxe estive estava dei vim vi li vendi quis soube disse mantive'.split(
    ' ',
  ),
);
const PRESENT = new Set(
  'faco dou estou sou tenho vou venho vejo ponho mantenho atuo leio crio uso'.split(
    ' ',
  ),
);
const SAME_ROOT: Record<string, string> = {
  fiz: 'faz',
  faco: 'faz',
  fazia: 'faz',
  tive: 'ter',
  tinha: 'ter',
  tenho: 'ter',
  mantive: 'mant',
  mantinha: 'mant',
  mantenho: 'mant',
};
/** Começos de verbo comuns em currículo. Os mesmos servem para substantivo. */
const VERB_ROOTS =
  /^(?:acompanh|administr|ajud|ajust|analis|apoi|apresent|aprend|atend|atualiz|aument|automatiz|busc|cadastr|calcul|colabor|confir|confer|configur|constru|control|coorden|corrij|cri|cuid|defin|desenh|desenvolv|document|elabor|emit|ensin|entreg|escrev|estud|execut|form|gerenci|implant|implement|instal|integr|lev|lider|ligu|mant|melhor|migr|mont|negoci|orient|organiz|particip|planej|prepar|prest|program|public|realiz|receb|reduz|registr|resolv|respond|revis|separ|supervision|test|trabalh|trein|troc|utiliz|vend)o$/;
/** Sem ser verbo, terminam em "o" e abrem frase de currículo. */
const NOT_A_VERB =
  /^(?:como|mesmo|todo|tanto|quando|pelo|segundo|primeiro|novo|curso|projeto|banco|grupo|tempo|ensino|modelo|servico|campo|prazo|texto|[a-z]*(?:mento|tico|gico|rico|ado|ido|ivo|oso|ismo|ando|endo|indo|eiro|ario|orio))$/;
const PAST_ENDING = /^[a-z]{2,}(?:ei|[bcdfghjlmnpqrstuvxz]i|ui|ai|ava|ia)$/;
const NOT_PAST =
  /^(?:sei|lei|rei|aqui|ali|hoje|assim|api|uti|dia|via|quais|mais|demais|[a-z]*(?:aria|oria|gia|fia|mia|tria|ncia|ais|eis))$/;

// "Cadastro de clientes" é a tarefa; "Cuido de clientes" é o que a pessoa faz.
const AFTER_NOUN = /^(?:de|d[ao]s?|à|às|aos?)$/i;
const TAKES_OF = /^(?:cuid|particip|precis|dispo|trat|gost)/;
const ENDS = /^(?:e|ou)?$/i;
// Antes do verbo: "Hoje cuido", "Também cuido", "Eu cuido".
const BEFORE_VERB = /^(?:e|eu|tambem|hoje|atualmente|depois|ja|ainda|nao)$/;

const rootOf = (word: string): string =>
  (SAME_ROOT[word] ?? word.replace(/(?:ei|ava|ia|i|o)$/, ''))
    .replace(/qu$/, 'c')
    .replace(/gu$/, 'g')
    .slice(0, 4);

function readVerb(
  raw: string,
  next: string,
  opensSentence: boolean,
): OwnVerb | null {
  // Sigla e nome próprio no meio da frase não são verbo.
  if (/^\p{Lu}{2}/u.test(raw) || (!opensSentence && /^\p{Lu}/u.test(raw)))
    return null;
  const word = plain(raw);
  const verb = (tense: Tense) => ({ root: rootOf(word), tense });
  if (PAST.has(word)) return verb('past');
  if (PRESENT.has(word)) return verb('present');

  // "Gerência" e "técnico" têm acento; "fazia" e "cuido" não.
  const isAccented = /[áâãàéêíóôõú]/i.test(raw) && !/[aou]í$/i.test(raw);
  if (isAccented) return null;
  const isNoun = AFTER_NOUN.test(next) && !TAKES_OF.test(word);
  if (PAST_ENDING.test(word) && !NOT_PAST.test(word)) {
    return /ia$/.test(word) && isNoun ? null : verb('past');
  }
  if (!/^[a-z]{3,}o$/.test(word) || isNoun || ENDS.test(next)) return null;
  const isVerb =
    VERB_ROOTS.test(word) || (opensSentence && !NOT_A_VERB.test(word));
  return isVerb ? verb('present') : null;
}

/** Verbos da própria pessoa, no começo de cada parte da frase. */
export function findOwnVerbs(text: string): OwnVerb[] {
  return text.split(/(?<=[.!?;:])\s+|\n/).flatMap((sentence) =>
    sentence.split(/,\s+|\s+(?=e\s)/).flatMap((part, index) => {
      const words = part
        .split(/\s+/)
        .map((word) => word.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, ''))
        .filter(Boolean);
      let at = 0;
      while (BEFORE_VERB.test(plain(words[at] ?? ''))) at++;
      const verb =
        words[at] &&
        readVerb(words[at], words[at + 1] ?? '', index === 0 && at === 0);
      return verb ? [verb] : [];
    }),
  );
}

/** Tempo dos verbos da pessoa, ou null se não há verbo ou há os dois. */
export function tenseOf(text: string): Tense | null {
  const tenses = new Set(findOwnVerbs(text).map(({ tense }) => tense));
  return tenses.size === 1 ? [...tenses][0] : null;
}

/**
 * "Reduzi" não vira "Reduzo", nem "Cuido" vira "Cuidei". Frase sem verbo, como
 * "Desenvolvimento de telas", fica no passado se o emprego acabou. No atual vale
 * qualquer um: a tarefa pode continuar ou já estar pronta.
 */
export function changesTense(
  original: string,
  answer: string,
  text: string,
  period: Tense | null | undefined,
): boolean {
  const own = findOwnVerbs(original);
  const said = [...own, ...findOwnVerbs(answer)];
  const allowed = new Set(said.map(({ tense }) => tense));
  if (!own.length && period) {
    allowed.add('past');
    if (period === 'present') allowed.add('present');
  }

  return findOwnVerbs(text).some(({ root, tense }) => {
    const same = said.filter((verb) => verb.root === root);
    if (same.length) return !same.some((verb) => verb.tense === tense);
    return allowed.size > 0 && !allowed.has(tense);
  });
}
