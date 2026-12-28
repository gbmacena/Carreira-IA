import { Injectable } from '@nestjs/common';
import { ResumeTemplate } from '@prisma/client';
import * as path from 'path';
import * as PDFDocument from 'pdfkit';
import { Logger } from '../../shared/utils/logger.util';
import { ResumeContent } from '../resume-content';
import { Block, layOutPages, Page } from './pages';
import { Part, TemplateDesign, TEMPLATES } from './templates';
import { Fragment, Run, TextStyle, wrapText } from './text-lines';

const FONTS = path.join(__dirname, 'fonts');
const PAGE = { width: 595.28, height: 841.89 };
const PERIOD_GAP = 12;
const BULLET = '•';

// Ligadura troca "fi" por um símbolo só, e a busca no PDF deixa de achar.
const FEATURES = { liga: false, clig: false, dlig: false } as any;

// Equivalentes de símbolos que nem toda fonte tem.
const SIMILAR: Record<string, string> = {
  '→': '->',
  '←': '<-',
  '✓': '-',
  '✔': '-',
  '●': '•',
  '▪': '•',
  '■': '•',
  '‑': '-',
  '−': '-',
  '\u00a0': ' ',
  '\t': ' ',
  '\n': ' ',
};

interface DrawnLine {
  height: number;
  /** Distância do topo da linha até a base das letras. */
  baseline: number;
  fragments: Fragment[];
  underline?: Part['underline'];
  band?: Part['band'];
}

export interface ResumePdf {
  file: Buffer;
  pages: number;
}

@Injectable()
export class ResumePdfService {
  async create(
    content: ResumeContent,
    template: ResumeTemplate,
  ): Promise<ResumePdf> {
    const design = TEMPLATES[template];
    const document = new PDFDocument({
      autoFirstPage: false,
      size: 'A4',
      margin: 0,
      lang: 'pt-BR',
      info: {
        Title: ['Currículo', content.contact.name].filter(Boolean).join(' de '),
        Author: content.contact.name ?? undefined,
      },
    });
    for (const [name, file] of Object.entries(design.fonts)) {
      document.registerFont(name, path.join(FONTS, `${file}.ttf`));
    }

    const cleaned = this.onlyKnownSymbols(content, document);
    const pages = this.fit(cleaned, design, document);
    pages.forEach((page) => this.draw(page, design, document));
    return { file: await this.finish(document), pages: pages.length };
  }

  /** Usa a menor letra aceita só se ela fizer caber em uma página. */
  private fit(
    content: ResumeContent,
    design: TemplateDesign,
    document: PDFKit.PDFDocument,
  ): Page<DrawnLine>[] {
    const height = PAGE.height - 2 * design.margin.y;
    let first: Page<DrawnLine>[];
    for (const size of design.sizes) {
      const parts = design.build(content, size);
      const blocks = this.toBlocks(parts, design, document);
      const pages = layOutPages(blocks, height);
      if (pages.length === 1) return pages;
      first ??= pages;
    }
    return first;
  }

  private toBlocks(
    parts: Part[],
    design: TemplateDesign,
    document: PDFKit.PDFDocument,
  ): Block<DrawnLine>[] {
    const blocks: Block<DrawnLine>[] = [];
    for (const part of parts) {
      const lines = this.toLines(part, design, document);
      const last = blocks[blocks.length - 1];
      if (part.joinPrevious && last) {
        last.lines.push(...lines);
        last.after = part.after ?? 0;
        last.keepWithNext = part.keepWithNext;
      } else {
        blocks.push({
          lines,
          before: part.before ?? 0,
          after: part.after ?? 0,
          keepWithNext: part.keepWithNext,
          separator: part.separator,
        });
      }
    }
    return blocks;
  }

  private toLines(
    part: Part,
    { margin, metrics }: TemplateDesign,
    document: PDFKit.PDFDocument,
  ): DrawnLine[] {
    const measure = (text: string, style: TextStyle) =>
      this.use(style, document).widthOfString(text, {
        features: FEATURES,
      }) +
      (style.letterSpacing ?? 0) * text.length;

    const total = PAGE.width - 2 * margin.x;
    const indent = part.bullet?.indent ?? part.band?.paddingX ?? 0;
    // Período comprido ocupa quantas linhas precisar, sempre à direita.
    const right = wrapText(part.right ?? [], total / 2, measure);
    const rightWidth = Math.max(0, ...right.map((line) => line.width));
    const width = total - indent - (right.length ? rightWidth + PERIOD_GAP : 0);
    const texts = wrapText(part.left, width, measure, {
      justify: part.align === 'justify',
    });
    while (texts.length < Math.max(1, right.length)) {
      texts.push({ fragments: [], width: 0 });
    }

    const size = Math.max(...part.left.map(({ style }) => style.size));
    const space = part.lineHeight - size * (metrics.ascent + metrics.descent);
    const baseline = space / 2 + size * metrics.ascent;
    const move = (fragments: Fragment[], by: number) =>
      fragments.map((fragment) => ({ ...fragment, x: fragment.x + by }));

    return texts.map((text, index) => {
      const isFirst = index === 0;
      const isLast = index === texts.length - 1;
      const offset =
        margin.x +
        indent +
        (part.align === 'center' ? (width - text.width) / 2 : 0);
      const fragments = move(text.fragments, offset);

      if (isFirst && part.bullet) {
        const style = part.left[0].style;
        const mark: Run = {
          text: BULLET,
          style: { ...style, font: 'regular' },
        };
        const bullet = wrapText([mark], total, measure)[0].fragments;
        fragments.unshift(...move(bullet, margin.x + indent * 0.15));
      }
      const beside = right[index];
      if (beside) {
        fragments.push(
          ...move(beside.fragments, margin.x + total - beside.width),
        );
      }

      const padding = part.band?.paddingY ?? 0;
      const top = isFirst ? padding : 0;
      return {
        height:
          part.lineHeight +
          top +
          (isLast ? padding : 0) +
          (isLast && part.underline
            ? part.underline.gap + part.underline.width
            : 0),
        baseline: top + baseline,
        fragments,
        band: part.band,
        underline: isLast ? part.underline : undefined,
      };
    });
  }

  private draw(
    page: Page<DrawnLine>,
    { margin, separatorColor }: TemplateDesign,
    document: PDFKit.PDFDocument,
  ): void {
    document.addPage();
    const left = margin.x;
    const width = PAGE.width - 2 * margin.x;
    const rule = (y: number, thickness: number, color: string) =>
      document
        .moveTo(left, y)
        .lineTo(left + width, y)
        .lineWidth(thickness)
        .strokeColor(color)
        .stroke();

    for (const y of page.separators) rule(margin.y + y, 0.5, separatorColor);
    for (const { line, y } of page.lines) {
      const top = margin.y + y;
      if (line.band) {
        document.rect(left, top, width, line.height).fill(line.band.color);
      }
      if (line.underline) {
        const { width: thickness, color } = line.underline;
        rule(top + line.height - thickness / 2, thickness, color);
      }
      for (const { text, style, x, width: length, link } of line.fragments) {
        this.use(style, document)
          .fillColor(style.color ?? '#000000')
          .text(text, x, top + line.baseline, {
            lineBreak: false,
            baseline: 'alphabetic',
            characterSpacing: style.letterSpacing ?? 0,
            features: FEATURES,
          });
        if (link) document.link(x, top, length, line.height, link);
      }
    }
  }

  private use(
    { font, size }: TextStyle,
    document: PDFKit.PDFDocument,
  ): PDFKit.PDFDocument {
    return document.font(font).fontSize(size);
  }

  /** Emoji e símbolos sem desenho na fonte sairiam como quadrados. */
  private onlyKnownSymbols(
    content: ResumeContent,
    document: PDFKit.PDFDocument,
  ): ResumeContent {
    document.font('regular');
    const font = (document as any)._font.font;
    let removed = 0;
    const clean = (text: string) =>
      [...text.normalize('NFC')]
        .map((letter) => SIMILAR[letter] ?? letter)
        .join('')
        .replace(/./gsu, (letter) => {
          if (font.hasGlyphForCodePoint(letter.codePointAt(0))) return letter;
          removed++;
          return '';
        })
        .replace(/ {2,}/g, ' ')
        .trim();

    const cleaned = JSON.parse(JSON.stringify(content), (key, value) =>
      typeof value === 'string' && key !== 'url' && key !== 'type'
        ? clean(value)
        : value,
    );
    if (removed) {
      Logger.warn('ResumePdfService', `${removed} símbolo(s) sem desenho`);
    }
    return cleaned;
  }

  private finish(document: PDFKit.PDFDocument): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      document.on('data', (chunk) => chunks.push(chunk));
      document.on('end', () => resolve(Buffer.concat(chunks)));
      document.on('error', reject);
      document.end();
    });
  }
}
