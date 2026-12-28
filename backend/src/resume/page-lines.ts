/** Pedaço de texto como o PDF guarda: `y` cresce de baixo para cima. */
export interface TextItem {
  text: string;
  x: number;
  y: number;
  width: number;
  size: number;
}

export interface TextLine {
  text: string;
  x: number;
  y: number;
  end: number;
  size: number;
}

// Medidas em relação ao tamanho da letra.
const SAME_LINE = 0.35;
const WORD_GAP = 0.18;
const TAB_GAP = 2;

// Colunas: faixa vazia de alto a baixo, com bastante texto dos dois lados.
const GUTTER = 10;
const MIN_COLUMN_LINES = 6;
const MAX_ALIGNED = 0.6;

/**
 * Monta as linhas de uma página na ordem de leitura. Textos separados na mesma
 * altura ganham espaço ou, quando a distância é grande, tabulação: é o caso da
 * data no canto direito, que saía colada no nome da empresa.
 */
export function buildPageLines(
  items: TextItem[],
  pageWidth: number,
): TextLine[] {
  const visible = items
    .map((item) => ({ ...item, text: cleanText(item.text) }))
    .filter((item) => item.text.trim() && item.size > 0);

  const columns = findColumns(visible, pageWidth);
  if (!columns) return joinLines(visible);

  const { x, top, bottom } = columns;
  const inside = (item: TextItem) => item.y < top && item.y > bottom;
  return [
    visible.filter((item) => item.y >= top),
    visible.filter((item) => inside(item) && item.x < x),
    visible.filter((item) => inside(item) && item.x >= x),
    visible.filter((item) => item.y <= bottom),
  ].flatMap(joinLines);
}

/** Troca ligaduras por letras e tira ícones de fonte e caracteres de controle. */
function cleanText(text: string): string {
  return text
    .replace(/[\uFB00-\uFB06]/g, (ligature) => ligature.normalize('NFKC'))
    .replace(/[\p{Cc}\p{Co}\p{Cs}\uFFFD\u200B\uFEFF\u00AD]/gu, ' ')
    .replace(/\s/g, ' ')
    .normalize('NFC');
}

function joinLines(items: TextItem[]): TextLine[] {
  const rows: TextItem[][] = [];
  for (const item of [...items].sort((a, b) => b.y - a.y)) {
    const row = rows[rows.length - 1];
    const reference = row?.[0];
    if (
      reference &&
      reference.y - item.y <= SAME_LINE * Math.max(reference.size, item.size)
    ) {
      row.push(item);
    } else {
      rows.push([item]);
    }
  }
  return rows.map(joinRow).filter((line) => line.text);
}

function joinRow(row: TextItem[]): TextLine {
  const sorted = [...row].sort((a, b) => a.x - b.x);
  let text = '';
  let end = sorted[0].x;

  for (const item of sorted) {
    const gap = (item.x - end) / item.size;
    if (text && gap > TAB_GAP) text += '\t';
    else if (text && gap > WORD_GAP) text += ' ';
    text += item.text;
    end = Math.max(end, item.x + item.width);
  }

  return {
    text: text
      .replace(/ *\t */g, '\t')
      .replace(/ {2,}/g, ' ')
      .trim(),
    x: sorted[0].x,
    y: sorted[0].y,
    end,
    size: Math.max(...sorted.map((item) => item.size)),
  };
}

/**
 * Procura duas colunas independentes. Rótulo e valor, ou empresa e data, também
 * deixam um vão no meio, mas ali os dois lados ficam na mesma altura.
 */
function findColumns(items: TextItem[], pageWidth: number) {
  let best: { x: number; top: number; bottom: number; lines: number } = null;

  for (let left = pageWidth * 0.2; left < pageWidth * 0.75; left += 3) {
    const right = left + GUTTER;
    const crossing = items
      .filter((item) => item.x < right && item.x + item.width > left)
      .map((item) => item.y);
    const limits = [Infinity, ...crossing.sort((a, b) => b - a), -Infinity];

    for (let i = 0; i < limits.length - 1; i++) {
      const [top, bottom] = [limits[i], limits[i + 1]];
      const heights = (onLeft: boolean) =>
        new Set(
          items
            .filter((item) => item.y < top && item.y > bottom)
            .filter((item) => item.x < left === onLeft)
            .map((item) => Math.round(item.y)),
        );
      const leftLines = heights(true);
      const rightLines = heights(false);
      const smaller = Math.min(leftLines.size, rightLines.size);
      if (smaller < MIN_COLUMN_LINES) continue;

      const aligned = [...leftLines].filter((y) => rightLines.has(y)).length;
      const lines = leftLines.size + rightLines.size;
      if (aligned <= MAX_ALIGNED * smaller && lines > (best?.lines ?? 0)) {
        best = { x: right, top, bottom, lines };
      }
    }
  }
  return best;
}
