import { plain, plainWords } from './plain-text';

/** Palavras que só levam maiúscula quando abrem a frase. */
const SMALL = new Set(
  (
    'um uma uns umas o a os as de do da dos das em no na nos nas por pelo pela pelos pelas para com sem ' +
    'e ou mais menos cerca quase ate desde so todo toda todos todas cada entre sobre como quando ' +
    'dois duas tres quatro cinco seis sete oito nove dez vinte trinta cem mil metade'
  ).split(' '),
);

/**
 * "Um site para Umas 60 pessoas": a maiúscula veio do começo da resposta. Se a
 * palavra seguinte também tem, pode ser nome, como "Para Todos".
 */
export function fixCapitals(text: string): string {
  return text.replace(
    /(?<=[\p{L}\d,)%] )\p{Lu}\p{Ll}*(?= [\p{Ll}\d])/gu,
    (word) => (SMALL.has(plain(word)) ? word.toLowerCase() : word),
  );
}

const MIN_LENGTH = 7;
const KEPT = 3;

/**
 * "Cadstro" no lugar de "cadastro": falta uma letra no meio de uma palavra que
 * a pessoa escreveu. Letra a mais ou trocada passa, porque pode ser a IA
 * corrigindo a pessoa. Letra dobrada que sai também.
 */
export function dropsLetter(source: string, text: string): boolean {
  const known = new Set(plainWords(source));
  return plainWords(text).some(
    (word) =>
      word.length >= MIN_LENGTH &&
      !known.has(word) &&
      [...known].some((right) => isMissingLetter(word, right)),
  );
}

function isMissingLetter(word: string, right: string): boolean {
  if (right.length !== word.length + 1) return false;
  let at = 0;
  while (at < word.length && word[at] === right[at]) at++;
  return (
    at >= KEPT &&
    word.length - at >= KEPT &&
    word.slice(at) === right.slice(at + 1) &&
    right[at] !== right[at - 1]
  );
}
