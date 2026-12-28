import * as pdfParse from 'pdf-parse';
import { parentPort, workerData } from 'worker_threads';
import { buildPageLines, TextLine } from './page-lines';
import { RESUME_CONFIG } from './resume.config';

/** Texto do PDF na ordem de leitura. Em `links`, `line` é o índice em `lines`. */
export interface PdfContent {
  pages: number;
  lines: string[];
  links: { url: string; line: number | null }[];
}

const SAFE_LINK = /^(?:https?:\/\/|mailto:|tel:)/i;

/** O endereço de "LinkedIn" ou "GitHub" clicável não aparece no texto. */
function lineOfLink(rect: number[], lines: TextLine[]): number {
  const [x1, y1, x2, y2] = rect;
  const middle = (Math.min(y1, y2) + Math.max(y1, y2)) / 2;
  return lines.findIndex(
    (line) =>
      middle >= line.y - line.size * 0.4 &&
      middle <= line.y + line.size &&
      Math.max(x1, x2) >= line.x &&
      Math.min(x1, x2) <= line.end,
  );
}

async function read(file: Uint8Array): Promise<PdfContent> {
  const lines: string[] = [];
  const links: PdfContent['links'] = [];

  // Uma cópia com memória própria: em arquivo pequeno, o Buffer divide memória
  // com outros, e o leitor se perde.
  const { numpages } = await pdfParse(new Uint8Array(file) as Buffer, {
    max: RESUME_CONFIG.MAX_PAGES,
    pagerender: async (page: any) => {
      const { items } = await page.getTextContent();
      const pageLines = buildPageLines(
        items.map(({ str, transform, width }: any) => ({
          text: str,
          x: transform[4],
          y: transform[5],
          width,
          size: Math.hypot(transform[2], transform[3]),
        })),
        page.getViewport(1).width,
      );

      for (const { url, rect } of await page.getAnnotations()) {
        if (!url || !SAFE_LINK.test(url)) continue;
        const line = lineOfLink(rect, pageLines);
        links.push({ url, line: line < 0 ? null : lines.length + line });
      }
      lines.push(...pageLines.map((line) => line.text));
      return '';
    },
  });

  return { pages: numpages, lines, links };
}

read(workerData).then(
  (content) => parentPort.postMessage({ content }),
  (error) => parentPort.postMessage({ error: error?.name ?? 'Error' }),
);
