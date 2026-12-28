import { buildPageLines, TextItem } from './page-lines';

const item = (text: string, x: number, y: number, width = text.length * 5) =>
  ({ text, x, y, width, size: 10 }) as TextItem;
const read = (items: TextItem[]) =>
  buildPageLines(items, 600).map((line) => line.text);

describe('buildPageLines', () => {
  it('separa a data que fica na mesma altura da empresa', () => {
    expect(
      read([
        item('Rota Clara Sistemas', 60, 700),
        item('mar. 2023', 450, 700),
        item(' – atual', 495, 700),
      ]),
    ).toEqual(['Rota Clara Sistemas\tmar. 2023 – atual']);
  });

  it('junta letras soltas e só põe espaço onde há distância', () => {
    expect(
      read([
        item('T', 60, 700, 6),
        item('roc', 66, 700, 15),
        item('a', 81, 700, 5),
        item('de', 89, 700, 10),
      ]),
    ).toEqual(['Troca de']);
  });

  it('ordena por altura, mesmo que o PDF guarde fora de ordem', () => {
    expect(
      read([item('rodapé', 60, 50), item('b', 90, 700), item('a', 60, 701)]),
    ).toEqual(['a\tb', 'rodapé']);
  });

  it('troca ligadura por letras e tira ícones e caracteres de controle', () => {
    expect(read([item('o\uFB01cina \uE0B1\u0000 x', 60, 700)])).toEqual([
      'oficina x',
    ]);
  });

  describe('colunas', () => {
    const column = (name: string, x: number, step: number, width: number) =>
      Array.from({ length: 8 }, (_, i) =>
        item(`${name}${i}`, x, 700 - i * step, width),
      );

    it('lê uma coluna de cada vez, entre o topo e o rodapé da página', () => {
      const names = (name: string) =>
        Array.from({ length: 8 }, (_, i) => `${name}${i}`);
      expect(
        read([
          item('Cabeçalho largo', 60, 760, 480),
          ...column('e', 60, 14, 120),
          ...column('d', 230, 17, 300),
          item('Rodapé largo', 60, 100, 480),
        ]),
      ).toEqual([
        'Cabeçalho largo',
        ...names('e'),
        ...names('d'),
        'Rodapé largo',
      ]);
    });

    it('não separa rótulo e valor, que ficam na mesma altura', () => {
      expect(
        read([
          ...column('rótulo', 60, 14, 60),
          ...column('valor', 230, 14, 300),
        ]),
      ).toEqual(Array.from({ length: 8 }, (_, i) => `rótulo${i}\tvalor${i}`));
    });
  });
});
