import {
  BadRequestException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { readFileSync } from 'fs';
import * as path from 'path';
import { buildPdf } from '../../test/pdf';
import { PdfReaderService } from './pdf-reader.service';
import { RESUME_CONFIG, RESUME_ERRORS } from './resume.config';

const example = (name: string) =>
  readFileSync(path.join(__dirname, '../../test/curriculos', name));
const paragraph = 'Cuidei do cadastro de clientes e dos pedidos da loja. ';

describe('PdfReaderService', () => {
  const service = new PdfReaderService();

  afterEach(() => jest.restoreAllMocks());

  it('lê currículo com data à direita, link clicável e acento', async () => {
    const { pages, lines, links } = await service.read(
      example('03-pleno-full-stack.pdf'),
    );

    expect(pages).toBe(2);
    expect(lines[0]).toBe('MARINA LOBATO');
    expect(lines).toContain('Rota Clara Sistemas\tmar. 2023 – atual');
    expect(lines).toContain('Troca de mudas e colheitas entre vizinhos');
    expect(links).toContainEqual({
      url: 'https://example.com/linkedin',
      line: 2,
    });
  });

  it('lê uma coluna de cada vez em currículo de duas colunas', async () => {
    const { lines } = await service.read(example('06-dados-duas-colunas.pdf'));
    const order = ['Contato', 'Idiomas', 'Resumo', 'Experiência', 'Projetos'];

    expect(lines.filter((line) => order.includes(line))).toEqual(order);
    expect(lines).toContain(
      'Fiz os relatórios mensais de atendimento no Power BI.',
    );
  });

  it('ignora link que não é endereço de site, e-mail ou telefone', async () => {
    const { links } = await service.read(
      buildPdf([
        [
          paragraph.repeat(2),
          { text: 'Site', x: 50, y: 700, link: 'https://example.com' },
          { text: 'Clique', x: 50, y: 600, link: 'javascript:alert(1)' },
        ],
      ]),
    );
    expect(links).toEqual([{ url: 'https://example.com/', line: 1 }]);
  });

  it.each([
    ['quase sem texto', [['Só isto']], RESUME_ERRORS.SCANNED],
    [
      'com 11 páginas',
      Array.from({ length: 11 }, () => [paragraph.repeat(2)]),
      RESUME_ERRORS.TOO_LONG,
    ],
    [
      'com mais de 30.000 caracteres',
      Array.from({ length: 2 }, () => Array(50).fill(paragraph.repeat(6))),
      RESUME_ERRORS.TOO_LONG,
    ],
  ])('recusa PDF %s', async (_, pages, message) => {
    await expect(service.read(buildPdf(pages))).rejects.toThrow(
      new UnprocessableEntityException(message),
    );
  });

  it('recusa arquivo que não abre e continua lendo os próximos', async () => {
    await expect(
      service.read(Buffer.from('%PDF-1.4 nada disso é um PDF')),
    ).rejects.toThrow(new BadRequestException(RESUME_ERRORS.UNREADABLE));

    const good = buildPdf([[paragraph.repeat(3)]]);
    const results = await Promise.all(
      Array.from({ length: 5 }, () => service.read(good)),
    );
    expect(results).toHaveLength(5);
  });

  it('desiste do PDF que demora', async () => {
    jest.replaceProperty(RESUME_CONFIG, 'READ_TIMEOUT_MS', 1);
    await expect(
      service.read(example('03-pleno-full-stack.pdf')),
    ).rejects.toThrow(RESUME_ERRORS.TOO_SLOW);
  });
});
