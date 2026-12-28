export interface TextStyle {
  font: 'regular' | 'bold' | 'italic';
  size: number;
  color?: string;
  letterSpacing?: number;
}

export interface Run {
  text: string;
  style: TextStyle;
  link?: string;
  /** Fica inteiro na mesma linha, como um telefone. */
  whole?: boolean;
}

export interface Fragment {
  text: string;
  style: TextStyle;
  x: number;
  width: number;
  link?: string;
}

export interface TextLine {
  fragments: Fragment[];
  width: number;
}

export type Measure = (text: string, style: TextStyle) => number;

type Piece = Omit<Fragment, 'x'>;

const spacesIn = (text: string) => text.split(' ').length - 1;

/** Palavras do texto. Uma palavra pode juntar pedaços de estilos diferentes. */
function splitWords(runs: Run[], measure: Measure, width: number): Piece[][] {
  const words: Piece[][] = [[]];
  for (const { text, style, link, whole } of runs) {
    const parts = whole ? [text] : text.split(/(?<= )/);
    for (const part of parts) {
      for (const piece of breakLong(part, style, measure, width)) {
        const word = words[words.length - 1];
        word.push({ text: piece, style, link, width: measure(piece, style) });
        if (piece.endsWith(' ') || piece !== part) words.push([]);
      }
    }
  }
  return words.filter((word) => word.length);
}

/** Endereço comprido demais para a linha é partido entre letras. */
function breakLong(
  text: string,
  style: TextStyle,
  measure: Measure,
  width: number,
): string[] {
  if (measure(text.trimEnd(), style) <= width) return [text];

  const pieces: string[] = [];
  let piece = '';
  for (const letter of text) {
    if (piece && measure(piece + letter, style) > width) {
      pieces.push(piece);
      piece = '';
    }
    piece += letter;
  }
  return [...pieces, piece];
}

const widthOf = (pieces: Piece[]) =>
  pieces.reduce((sum, { width }) => sum + width, 0);

function withoutLastSpace(pieces: Piece[], measure: Measure): Piece[] {
  const last = pieces[pieces.length - 1];
  const text = last.text.trimEnd();
  const kept = pieces.slice(0, -1);
  return text
    ? [...kept, { ...last, text, width: measure(text, last.style) }]
    : kept;
}

/** Junta vizinhos do mesmo estilo: menos comandos no PDF, texto mais limpo. */
function join(pieces: Piece[], measure: Measure): Piece[] {
  const joined: Piece[] = [];
  for (const piece of pieces) {
    const last = joined[joined.length - 1];
    if (last && last.style === piece.style && last.link === piece.link) {
      last.text += piece.text;
      last.width = measure(last.text, last.style);
    } else {
      joined.push({ ...piece });
    }
  }
  return joined;
}

export function wrapText(
  runs: Run[],
  width: number,
  measure: Measure,
  { justify = false } = {},
): TextLine[] {
  const lines: Piece[][] = [];
  let current: Piece[] = [];
  for (const word of splitWords(runs, measure, width)) {
    const candidate = withoutLastSpace([...current, ...word], measure);
    if (current.length && widthOf(candidate) > width) {
      lines.push(current);
      current = [];
    }
    current = [...current, ...word];
  }
  if (current.length) lines.push(current);

  // Justificada, cada palavra tem a sua posição.
  const byWord = (piece: Piece): Piece[] =>
    piece.text
      .split(/(?<= )/)
      .map((text) => ({ ...piece, text, width: measure(text, piece.style) }));

  return lines.map((pieces, index) => {
    const joined = join(withoutLastSpace(pieces, measure), measure);
    const natural = widthOf(joined);
    const spaces = joined.reduce((sum, { text }) => sum + spacesIn(text), 0);
    const isLast = index === lines.length - 1;
    const extra = justify && !isLast && spaces ? (width - natural) / spaces : 0;

    let x = 0;
    const fragments = (extra ? joined.flatMap(byWord) : joined).map((piece) => {
      const fragment: Fragment = { ...piece, x };
      x += piece.width + extra * spacesIn(piece.text);
      return fragment;
    });
    return { fragments, width: x };
  });
}
