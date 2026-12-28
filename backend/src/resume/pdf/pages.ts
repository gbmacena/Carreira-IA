export interface Block<Line extends { height: number }> {
  lines: Line[];
  /** Espaço antes e depois; entre dois blocos vale o maior. */
  before: number;
  after: number;
  /** Não pode ser o último da página: título e cabeçalho. */
  keepWithNext?: boolean;
  /** Linha que separa do bloco anterior. Some no topo da página. */
  separator?: { padding: number };
}

export interface PlacedLine<Line> {
  line: Line;
  y: number;
}

export interface Page<Line extends { height: number }> {
  lines: PlacedLine<Line>[];
  separators: number[];
}

const MIN_LINES_TOGETHER = 2;

const heightOf = (lines: { height: number }[]) =>
  lines.reduce((sum, { height }) => sum + height, 0);

/**
 * Distribui os blocos pelas páginas. Bloco só se divide quando não cabe em uma
 * página inteira; aí ficam pelo menos duas linhas de cada lado.
 */
export function layOutPages<Line extends { height: number }>(
  blocks: Block<Line>[],
  pageHeight: number,
): Page<Line>[] {
  const pages: Page<Line>[] = [{ lines: [], separators: [] }];
  let y = 0;
  let after = 0;

  const newPage = () => {
    pages.push({ lines: [], separators: [] });
    y = 0;
    after = 0;
  };
  const isTop = () => pages[pages.length - 1].lines.length === 0;
  const spaceBefore = (block: Block<Line>, top: boolean, previous: number) =>
    top
      ? 0
      : Math.max(previous, block.before) + (block.separator?.padding ?? 0);

  /** Altura do bloco com os seguintes de que ele não pode se separar. */
  const heightTogether = (index: number): number => {
    let total = 0;
    let previous = after;
    for (let i = index; i < blocks.length; i++) {
      const block = blocks[i];
      total += spaceBefore(block, i === index && isTop(), previous);
      const height = heightOf(block.lines);
      if (!block.keepWithNext) {
        const splits = height > pageHeight;
        return (
          total +
          (splits ? heightOf(block.lines.slice(0, MIN_LINES_TOGETHER)) : height)
        );
      }
      total += height;
      previous = block.after;
    }
    return total;
  };

  blocks.forEach((block, index) => {
    if (!isTop() && y + heightTogether(index) > pageHeight) newPage();

    if (!isTop() && block.separator) {
      const top = y + Math.max(after, block.before);
      pages[pages.length - 1].separators.push(top);
    }
    y += spaceBefore(block, isTop(), after);

    block.lines.forEach((line, i) => {
      const left = block.lines.slice(i);
      const overflows = y + line.height > pageHeight;
      // A penúltima vai junto, para a última não ficar sozinha.
      const leavesOne =
        left.length === MIN_LINES_TOGETHER && y + heightOf(left) > pageHeight;
      if (!isTop() && (overflows || leavesOne)) newPage();

      pages[pages.length - 1].lines.push({ line, y });
      y += line.height;
    });
    after = block.after;
  });
  return pages;
}
