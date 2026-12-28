import { QuestionKind } from '@prisma/client';
import { hasNewResult } from '../facts/guard';
import { findNames, isTool, jobToolsNotIn, namesNotIn } from '../facts/names';
import {
  countedAfter,
  findNumbers,
  isYear,
  TIME_UNITS,
} from '../facts/numbers';
import { hasRoot, plain, plainWords } from '../facts/plain-text';

export const MAX_QUESTIONS = 5;
const MAX_LENGTH = 160;

// Só pergunta aberta: "Você usou Docker?" sugere a resposta.
const OPEN_QUESTION =
  /^(?:(?:em|de|com|por|para|a|ate|desde|durante|no|na|ha) )?(?:o )?(?:quant[oa]s?|qual|quais|que|quem|como|onde|quando)\b/;
const EMPTY_WORDS = new Set(
  'para como pela pelo mais menos quando sobre esse essa este esta voce qual quais quantos quantas quanto quanta fazia foram eram sua seus suas durante entre cada tambem'.split(
    ' ',
  ),
);
const LEADERSHIP =
  'lider coorden gerenci chefi supervision dirig respons'.split(' ');
const OUTCOME = 'reduz reduc diminu aument elev melhor econom aceler'.split(
  ' ',
);

// A pessoa não guarda isso de cabeça, e ninguém pergunta em entrevista.
const TRIVIA =
  /\b(?:linhas? de codigo|commits?|distribuic(?:ao|oes) linux|vers(?:ao|oes)|ferramentas?|tecnologias?|linguage(?:m|ns)|bibliotecas? de codigo|frameworks?|(?:qua(?:l|is)|que) (?:sistemas?|programas?|aplicativos?) (?:foi|foram|era|eram|voce))\b/;
const ASKS_AMOUNT =
  /\bquant[oa]s?\b|quantidade|frequencia|\b(?:numero|total|volume|media|valor|tamanho|percentual|porcentagem)\b/;

// "Quantos leitos ou pacientes", "volume de acessos", "média diária de triagens".
const COUNTED_THINGS =
  /\bquant[oa]s (?!vezes)(.+)|\b(?:numero|total|volume|media|quantidade|tamanho)(?: [a-z]+)? d[aeo]s? (.+)/;
// Cortadas como `countedAfter` corta.
const STAFF =
  /^(?:profi|colabo|funcio|integr|membro|desenv|anali|colega|equipe|time)$/;
const PUBLIC = /^(?:client|usuari|pacien|aluno)$/;

export interface QuestionDraft {
  kind: QuestionKind;
  text: string;
}

/** O que a pergunta pede, pelo tipo declarado e pelo próprio texto. */
function whatItAsks({ kind, text }: QuestionDraft): Set<QuestionKind> {
  const simple = plain(text);
  const asks = new Set<QuestionKind>([kind]);
  if (/quanto tempo|quando|qual (?:foi |era )?o prazo/.test(simple)) {
    asks.add('DEADLINE');
    asks.delete('QUANTITY');
  } else if (/quant[oa]s?\b|quantidade/.test(simple)) {
    asks.add('QUANTITY');
  }
  return asks;
}

const root = (word: string) => word.replace(/s$/, '').slice(0, 5);

/** "Vue 3" diz a versão, não uma quantidade. */
const withoutVersions = (phrase: string) =>
  phrase.replace(/(\S+) \d+(?:\.\d+)*(?![\d,%])/g, (whole, word) =>
    [...findNames(word)].some(isTool) ? word : whole,
  );

/** O que a pergunta manda contar. Vazio quando não dá para saber. */
function askedThings(text: string): string[] {
  const match = plain(text).match(COUNTED_THINGS);
  const [first, second] = (match?.[1] ?? match?.[2] ?? '').split(/ (?:ou|e) /);
  // Em "quantas lojas usam o site e o painel", o "e" não junta duas contagens.
  const pair = first.includes(' ') ? [first] : [first, second ?? ''];
  return pair.map(countedAfter).filter(Boolean);
}

/** "40 lojas" não responde quantos pedidos, só quantas lojas. */
function isCounted(text: string, phrase: string): boolean {
  const asked = askedThings(text);
  const attends = hasRoot(plainWords(phrase), 'atend');
  const isSame = (thing: string, counted: string) =>
    thing === counted ||
    (STAFF.test(thing) && (counted === 'pessoa' || STAFF.test(counted))) ||
    (thing === 'pessoa' && (STAFF.test(counted) || PUBLIC.test(counted))) ||
    (attends && PUBLIC.test(thing) && counted === 'pessoa');

  return findNumbers(withoutVersions(phrase))
    .filter((number) => !isYear(number) && !TIME_UNITS.includes(number.unit))
    .some(
      ({ counts }) =>
        !asked.length ||
        !counts ||
        asked.some((thing) => isSame(thing, counts)),
    );
}

function alreadyWritten(
  kind: QuestionKind,
  text: string,
  phrase: string,
): boolean {
  const numbers = findNumbers(phrase);
  const words = plainWords(phrase);
  switch (kind) {
    case 'QUANTITY':
      return isCounted(text, phrase);
    case 'DEADLINE':
      return numbers.some(({ unit }) => TIME_UNITS.includes(unit));
    case 'ROLE':
      return LEADERSHIP.some((root) => hasRoot(words, root));
    case 'RESULT':
      return OUTCOME.some((root) => hasRoot(words, root));
  }
}

/** Motivo para descartar a pergunta, ou null quando ela serve. */
export function questionProblem(
  question: QuestionDraft,
  phrase: string,
  head: string,
  job?: string,
): string | null {
  const text = question.text.trim();
  if (!Object.values(QuestionKind).includes(question.kind)) return 'tipo';
  if (text.length > MAX_LENGTH || !text.endsWith('?')) return 'forma';
  if (!OPEN_QUESTION.test(plain(text))) return 'sugere a resposta';

  if (question.kind === 'TOOL' || TRIVIA.test(plain(text))) return 'detalhe';
  if (question.kind === 'QUANTITY' && !ASKS_AMOUNT.test(plain(text))) {
    return 'não pede quantidade';
  }

  // "Triagem" e "triagens" são a mesma palavra.
  const asked = new Set(plainWords(text).map(root));
  const cites = plainWords(phrase).some(
    (word) =>
      word.length >= 4 && !EMPTY_WORDS.has(word) && asked.has(root(word)),
  );
  if (!cites) return 'genérica';

  const source = `${phrase}\n${head}`;
  const known = findNumbers(source);
  const inventsNumber = findNumbers(text).some(
    ({ value }) => !known.some((number) => number.value === value),
  );
  if (
    inventsNumber ||
    namesNotIn(source, text).length ||
    jobToolsNotIn(source, text, job).length
  ) {
    return 'traz dado novo';
  }

  if (hasNewResult(source, text)) return 'supõe resultado';

  const repeated = [...whatItAsks(question)].some((kind) =>
    alreadyWritten(kind, text, phrase),
  );
  return repeated ? 'já está escrito' : null;
}
