import { Block, layOutPages } from './pages';

const PAGE = 100;
interface Line {
  height: number;
  name: string;
}
const block = (
  name: string,
  heights: number[],
  extra: Partial<Block<Line>> = {},
): Block<Line> => ({
  lines: heights.map((height, i) => ({ height, name: `${name}${i}` })),
  before: 0,
  after: 0,
  ...extra,
});
const names = (blocks: Block<Line>[]) =>
  layOutPages(blocks, PAGE).map(({ lines }) =>
    lines.map(({ line }) => line.name),
  );

describe('páginas do currículo', () => {
  it('título e cabeçalho vão com o primeiro item', () => {
    expect(
      names([
        block('texto', [70]),
        block('titulo', [10], { keepWithNext: true }),
        block('empresa', [10], { keepWithNext: true }),
        block('item', [10, 10]),
      ]),
    ).toEqual([['texto0'], ['titulo0', 'empresa0', 'item0', 'item1']]);
  });

  it('item que não cabe no resto da página passa inteiro', () => {
    expect(names([block('a', [80]), block('b', [15, 15])])).toEqual([
      ['a0'],
      ['b0', 'b1'],
    ]);
  });

  it('item maior que a página se divide com duas linhas de cada lado', () => {
    // 10 linhas cabem na página: sem a regra, a última ficaria sozinha.
    expect(
      names([block('a', Array(11).fill(10))]).map((l) => l.length),
    ).toEqual([9, 2]);
    expect(
      names([block('t', [85]), block('a', Array(12).fill(10))]).map(
        (l) => l.length,
      ),
    ).toEqual([1, 10, 2]);
  });

  it('entre blocos vale o maior espaço, e no topo nenhum', () => {
    const [first, second] = layOutPages(
      [
        block('a', [40], { after: 5 }),
        block('b', [40], { before: 9 }),
        block('c', [40], { before: 9, separator: { padding: 4 } }),
      ],
      PAGE,
    );
    expect(first.lines.map(({ y }) => y)).toEqual([0, 49]);
    expect(second.lines.map(({ y }) => y)).toEqual([0]);
    expect(second.separators).toEqual([]);
  });

  it('com alturas variadas, nada some, nada passa da página e título nunca fica no fim', () => {
    let seed = 7;
    const random = (max: number) => {
      seed = (seed * 1103515245 + 12345) % 2 ** 31;
      return seed % max;
    };
    for (let round = 0; round < 300; round++) {
      const blocks = Array.from({ length: 30 }, (_, i) => {
        const isTitle = i < 29 && random(3) === 0;
        return block(
          `${isTitle ? 'titulo' : 'item'}${i}-`,
          Array.from(
            { length: isTitle ? 1 : 1 + random(4) },
            () => 5 + random(8),
          ),
          { before: random(6), after: random(6), keepWithNext: isTitle },
        );
      });
      const pages = layOutPages(blocks, PAGE);

      expect(
        pages.flatMap(({ lines }) => lines.map(({ line }) => line)),
      ).toEqual(blocks.flatMap(({ lines }) => lines));
      for (const [index, { lines }] of pages.entries()) {
        const last = lines[lines.length - 1];
        expect(last.y + last.line.height).toBeLessThanOrEqual(PAGE);
        if (index < pages.length - 1) {
          expect(last.line.name).not.toMatch(/^titulo/);
        }
        // Nenhum item aqui passa de uma página: todos começam onde terminam.
        expect(lines[0].line.name).toMatch(/-0$/);
      }
    }
  });
});
