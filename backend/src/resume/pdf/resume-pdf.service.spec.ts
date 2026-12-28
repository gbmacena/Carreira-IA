import { ResumeTemplate } from '@prisma/client';
import { exampleResume } from '../../../test/curriculo-exemplo';
import { PdfReaderService } from '../pdf-reader.service';
import { ResumeContent, ResumeEntry, SECTION_TYPES } from '../resume-content';
import { ResumePdfService } from './resume-pdf.service';

import * as pdfjs from 'pdf-parse/lib/pdf.js/v1.10.100/build/pdf.js';
// Sem isto, o leitor tenta criar fontes em uma página que não existe no Node.
pdfjs.PDFJS.disableFontFace = true;

const templates = Object.values(ResumeTemplate);
const A4 = { width: 595, height: 842 };

/** Posição de cada texto, para achar o que sai da folha. */
async function texts(file: Buffer) {
  const document = await pdfjs.getDocument(new Uint8Array(file));
  const all: {
    text: string;
    page: number;
    x: number;
    end: number;
    y: number;
  }[] = [];
  for (let page = 1; page <= document.numPages; page++) {
    const { items } = await (await document.getPage(page)).getTextContent();
    for (const { str, transform, width } of items) {
      const [, , , , x, y] = transform;
      all.push({ text: str, page, x, end: x + width, y });
    }
  }
  return all;
}

/** O que cada desenho de letra representa; ligadura representa duas. */
async function glyphs(file: Buffer): Promise<string[]> {
  const document = await pdfjs.getDocument(new Uint8Array(file));
  const page = await document.getPage(1);
  const { fnArray, argsArray } = await page.getOperatorList();
  return argsArray
    .filter((_: unknown, i: number) => fnArray[i] === pdfjs.OPS.showText)
    .flatMap(([shown]: any[]) => shown)
    .filter((glyph: any) => typeof glyph === 'object' && glyph)
    .map(({ unicode }: any) => unicode);
}

const nothing = { org: null, role: null, period: null, detail: null };
const change = (changes: Partial<ResumeContent>): ResumeContent => ({
  ...exampleResume,
  ...changes,
});
const contact = (changes: Partial<ResumeContent['contact']>) =>
  change({ contact: { ...exampleResume.contact, ...changes } });

const longResume = change({
  sections: [
    {
      type: 'EXPERIENCE',
      title: null,
      entries: Array.from({ length: 9 }, (_, job) => ({
        org: `Empresa ${job}`,
        role: 'Analista',
        period: `${2000 + job} – ${2001 + job}`,
        detail: null,
        items: Array.from({ length: 6 }, (_, i) => ({
          text: `Item ${job}.${i} com texto comprido o bastante para ocupar mais de uma linha da folha em qualquer um dos três visuais, fim${job}x${i}.`,
        })),
      })),
    },
  ],
});

describe('ResumePdfService', () => {
  const service = new ResumePdfService();
  const reader = new PdfReaderService();
  const create = async (content: ResumeContent, template: ResumeTemplate) =>
    (await service.create(content, template)).file;
  const entry = (fields: Partial<ResumeEntry>) =>
    change({
      sections: [
        {
          type: 'EXPERIENCE',
          title: null,
          entries: [{ ...nothing, items: [{ text: 'Item.' }], ...fields }],
        },
      ],
    });

  describe.each(templates)('%s', (template) => {
    it('traz o currículo inteiro, com acentos, na ordem de leitura', async () => {
      const { file } = await service.create(exampleResume, template);
      const { lines } = await reader.read(file);
      const text = lines.join(' ').replace(/\s+/g, ' ').toLowerCase();

      let at = 0;
      for (const { entries } of exampleResume.sections.filter(
        ({ type }) => type === 'EXPERIENCE',
      )) {
        for (const { org, role, period, items } of entries) {
          const head = [org, role, period].map((part) =>
            text.indexOf(part.toLowerCase(), at),
          );
          expect(Math.min(...head)).toBeGreaterThan(-1);
          at = Math.max(...head);
          for (const item of items) {
            const found = text.indexOf(item.text.toLowerCase(), at);
            expect({ item: item.text, found: found > at }).toEqual({
              item: item.text,
              found: true,
            });
            at = found;
          }
        }
      }
      for (const { entries } of exampleResume.sections) {
        for (const { org, role, period, items } of entries) {
          for (const part of [org, role, period, ...items.map((i) => i.text)]) {
            if (part) expect(text).toContain(part.toLowerCase());
          }
        }
      }
    });

    it('os contatos são links', async () => {
      const { file } = await service.create(exampleResume, template);
      const { links } = await reader.read(file);
      expect(links.map(({ url }) => url)).toEqual([
        'mailto:marina@example.com',
        ...exampleResume.contact.links.map(({ url }) => url),
      ]);
    });

    it('não usa ligadura', async () => {
      const { file } = await service.create(
        contact({ title: 'Oficina eficiente de fluxo e affinity' }),
        template,
      );
      const drawn = await glyphs(file);
      expect(drawn.join('')).toContain('Oficina eficiente de fluxo e affinity');
      expect(drawn.filter((letters) => letters.length > 1)).toEqual([]);
    });

    it('nome e endereço compridos não saem da folha', async () => {
      const { file } = await service.create(
        change({
          contact: {
            ...exampleResume.contact,
            name: 'Maria Aparecida Conceição de Albuquerque Montenegro Vasconcelos Figueiredo dos Santos',
            links: Array.from({ length: 8 }, (_, i) => ({
              label: `perfil-${i}.example.com/${'x'.repeat(30)}`,
              url: `https://example.com/${i}`,
            })),
          },
          sections: [
            {
              type: 'EXPERIENCE',
              title: null,
              entries: [
                {
                  org: 'Associação Brasileira de Pesquisa e Desenvolvimento de Tecnologia Aplicada ao Transporte',
                  role: 'Analista',
                  period: 'setembro de 2020 – novembro de 2023',
                  detail: null,
                  items: [{ text: `Endereço ${'abcdefghij'.repeat(20)}` }],
                },
              ],
            },
          ],
        }),
        template,
      );
      for (const { x, end, y, text } of await texts(file)) {
        const inside = x >= 40 && end <= A4.width - 40 && y > 30 && y < 815;
        expect({ text, inside }).toEqual({ text, inside: true });
      }
    });

    it('período comprido quebra a linha, e não é cortado', async () => {
      const file = await create(
        entry({
          org: 'Hospital Santa Clara',
          role: 'Técnica de enfermagem',
          period:
            'de janeiro de 2021 até o momento atual, com pausa no fim de 2022 (4 anos e 11 meses de trabalho)',
        }),
        template,
      );
      const text = (await reader.read(file)).lines.join(' ');
      expect(text).toContain('11 meses');
      expect(text).toContain('trabalho)');
    });

    it('nenhum texto some, por mais comprido que seja o campo', async () => {
      let sent = 0;
      // Cada palavra é única: se faltar uma, dá para dizer de onde ela saiu.
      const long = (field: string) =>
        Array.from({ length: 28 }, () => `${field}${++sent}z`).join(' ');
      const { sections, ...rest } = change({
        contact: {
          name: long('nome'),
          title: long('titulo'),
          city: long('cidade'),
          email: `${long('email').replace(/ /g, '.')}@example.com`,
          phone: long('fone'),
          links: [
            {
              label: long('link').replace(/ /g, '/'),
              url: 'https://a.example',
            },
          ],
        },
        sections: SECTION_TYPES.map((type) => ({
          type,
          title: long(`secao${type}`),
          entries: [
            {
              org: long(`${type}empresa`),
              role: long(`${type}cargo`),
              period: long(`${type}periodo`),
              detail: long(`${type}detalhe`),
              items: [{ text: long(`${type}item`) }],
            },
            { ...nothing, org: long(`${type}so`), items: [] },
            { ...nothing, period: long(`${type}data`), items: [] },
          ],
        })),
      });
      const file = await create({ ...rest, sections }, template);

      const printed = await texts(file);
      const page = printed.map(({ text }) => text).join(' ');
      const packed = page.replace(/\s+/g, '').toLowerCase();
      const wanted = JSON.stringify({ ...rest, sections })
        .match(/[a-z]+\d+z/gi)
        // Só as seções de outros assuntos usam o título da pessoa.
        .filter((word) => !/^secao(?!OTHER)/.test(word));
      expect(wanted.length).toBeGreaterThan(1000);
      expect(
        wanted.filter((word) => !packed.includes(word.toLowerCase())),
      ).toEqual([]);
      expect(
        printed.filter(({ x, end }) => x < 40 || end > A4.width - 40),
      ).toEqual([]);
    });

    it('currículo longo passa de página sem partir item nem deixar cabeçalho no fim', async () => {
      const { file, pages } = await service.create(longResume, template);
      expect(pages).toBeGreaterThanOrEqual(2);
      const all = await texts(file);

      const byPage = Array.from({ length: pages }, (_, i) =>
        all.filter(({ page }) => page === i + 1).map(({ text }) => text),
      );
      for (const page of byPage) {
        const text = page.join(' ');
        const starts = text.match(/Item \d\.\d/g) ?? [];
        expect(text.match(/fim\d\s*x\d/g) ?? []).toHaveLength(starts.length);
        expect(page[page.length - 1]).toMatch(/\.$/);
      }
      expect(
        all
          .map(({ text }) => text)
          .join(' ')
          .match(/fim/g),
      ).toHaveLength(54);
    });
  });

  it('o clássico do exemplo tem 2 páginas, e o compacto, 1', async () => {
    const count = async (template: ResumeTemplate) =>
      (await service.create(exampleResume, template)).pages;
    expect(await count('CLASSIC')).toBe(2);
    expect(await count('COMPACT')).toBe(1);
  });

  it('o detalhado de carreira longa chega a 3 páginas', async () => {
    const [jobs] = longResume.sections;
    const { pages } = await service.create(
      change({ sections: [{ ...jobs, entries: jobs.entries.slice(0, 7) }] }),
      'DETAILED',
    );
    expect(pages).toBe(3);
  });

  it('o compacto diminui a letra para caber, e não corta quando não cabe', async () => {
    const withItems = (count: number) =>
      change({
        sections: [
          {
            type: 'OTHER',
            title: 'Atividades',
            entries: [
              {
                ...nothing,
                items: Array.from({ length: count }, (_, i) => ({
                  text: `Atividade ${i}`,
                })),
              },
            ],
          },
        ],
      });
    // 57 linhas de 10 pt não cabem; de 9,5 ou 9 pt, sim.
    const tight = await service.create(withItems(57), 'COMPACT');
    expect(tight.pages).toBe(1);

    const over = await service.create(withItems(90), 'COMPACT');
    expect(over.pages).toBe(2);
    const all = (await texts(over.file)).map(({ text }) => text).join(' ');
    expect(all).toContain('Atividade 89');
  });

  it('no detalhado, a data do projeto sem cargo fica ao lado do nome', async () => {
    const content = change({
      sections: [
        {
          type: 'PROJECTS',
          title: null,
          entries: [
            {
              ...nothing,
              org: 'Achados',
              period: '2024',
              items: [{ text: 'Fiz o site.' }],
            },
          ],
        },
      ],
    });
    const printed = await texts(await create(content, 'DETAILED'));
    const lineOf = (wanted: string) =>
      printed.find(({ text }) => text.includes(wanted)).y;
    expect(Math.abs(lineOf('2024') - lineOf('Achados'))).toBeLessThan(2);
  });

  it('troca ou retira símbolo sem desenho na fonte', async () => {
    const { file } = await service.create(
      contact({ title: 'Suporte 🚀 → Dados' }),
      'COMPACT',
    );
    expect((await glyphs(file)).join('')).toContain('Suporte -> Dados');
  });

  it('seção vazia não aparece, e currículo só com nome abre', async () => {
    const { file } = await service.create(
      change({ sections: [{ type: 'SKILLS', title: null, entries: [] }] }),
      'CLASSIC',
    );
    const all = (await texts(file)).map(({ text }) => text).join(' ');
    expect(all).not.toMatch(/habilidades/i);
  });

  it('quem tem menos de um ano de trabalho mostra os projetos antes no compacto', async () => {
    const order = async (period: string) => {
      const { file } = await service.create(
        change({
          sections: exampleResume.sections.map((section) =>
            section.type === 'EXPERIENCE'
              ? { ...section, entries: [{ ...section.entries[0], period }] }
              : section,
          ),
        }),
        'COMPACT',
      );
      const all = (await texts(file)).map(({ text }) => text.trim());
      return all.indexOf('Projetos') < all.indexOf('Experiência');
    };
    expect(await order('fev. 2024 – jul. 2024')).toBe(true);
    expect(await order('2020 – 2023')).toBe(false);
    expect(await order('desde a faculdade')).toBe(false);
  });
});
