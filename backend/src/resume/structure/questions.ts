import { QuestionKind } from '@prisma/client';
import { findNames, isTool, jobToolsNotIn, namesNotIn } from '../facts/names';
import { findNumbers, isYear, TIME_UNITS } from '../facts/numbers';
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
  if (/ferramenta|tecnologia|linguage/.test(simple)) asks.add('TOOL');
  return asks;
}

/** "Vue 3" diz a versão, não uma quantidade. */
const withoutVersions = (phrase: string) =>
  phrase.replace(/(\S+) \d+(?:\.\d+)*(?![\d,%])/g, (whole, word) =>
    [...findNames(word)].some(isTool) ? word : whole,
  );

function alreadyWritten(kind: QuestionKind, phrase: string): boolean {
  const numbers = findNumbers(phrase);
  const words = plainWords(phrase);
  switch (kind) {
    case 'QUANTITY':
      return findNumbers(withoutVersions(phrase)).some(
        (number) => !isYear(number) && !TIME_UNITS.includes(number.unit),
      );
    case 'DEADLINE':
      return numbers.some(({ unit }) => TIME_UNITS.includes(unit));
    case 'TOOL':
      return [...findNames(phrase)].some(isTool);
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

  const asked = new Set(plainWords(text));
  const cites = plainWords(phrase).some(
    (word) => word.length >= 4 && !EMPTY_WORDS.has(word) && asked.has(word),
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

  const repeated = [...whatItAsks(question)].some((kind) =>
    alreadyWritten(kind, phrase),
  );
  return repeated ? 'já está escrito' : null;
}
