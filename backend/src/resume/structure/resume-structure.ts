import { randomUUID } from 'crypto';
import { QuestionKind } from '@prisma/client';
import { plain, plainWords } from '../facts/plain-text';
import {
  PrintedContact,
  ResumeEntry,
  ResumeSection,
  SECTION_TYPES,
  SectionType,
} from '../resume-content';
import { SourceContact } from '../resume-text';
import { besidesContact, labelLink, shortUrl } from './contact-lines';
import { MAX_QUESTIONS, questionProblem } from './questions';

interface AiEntry {
  head?: number[];
  org?: string;
  role?: string;
  period?: string;
  items?: number[][];
}
/** Resposta da IA, ainda sem conferir. Linhas contam a partir de 1. */
export interface AiStructure {
  nameLine?: number;
  titleLine?: number;
  sections?: {
    type?: string;
    titleLine?: number;
    entries?: AiEntry[];
  }[];
  weakLines?: number[];
}
export interface AiQuestion {
  line?: number;
  kind?: string;
  text?: string;
}

/** Texto do currículo original. Com `itemId`, é um trecho que pode mudar. */
export interface StoredPiece {
  text: string;
  itemId: string | null;
}
export type StoredSection = ResumeSection<StoredPiece>;

export interface ItemDraft {
  id: string;
  originalText: string;
  /** De onde a frase nova pode tirar nomes, além dela mesma. */
  answerScope: string;
}
export interface ResumeDraft {
  contact: PrintedContact;
  sections: StoredSection[];
  items: ItemDraft[];
  questions: { itemId: string; kind: QuestionKind; text: string }[];
}

export interface StructureSource {
  /** Linhas sem dados pessoais, como a IA viu. */
  lines: string[];
  contact: SourceContact;
  jobDescription?: string | null;
}

const MAX_WEAK_LINES = 25;
const MAX_LOST_LINES = 0.2;
const MIN_PHRASE = 15;
const CHANGEABLE: SectionType[] = ['PROFILE', 'EXPERIENCE', 'PROJECTS'];
const BULLET = /^\s*(?:[•●▪■◦‣∙·*–—-]|o(?=\s\p{Lu}))\s+/u;

/** Trecho que pode mudar. */
interface Changeable {
  lines: number[];
  scope: string;
  isProfile: boolean;
}

interface DraftEntry extends Omit<ResumeEntry<never>, 'items'> {
  head: number[];
  /** Cada item é uma lista de linhas. */
  items: number[][];
}
interface DraftSection {
  type: SectionType;
  titleLine: number | null;
  entries: DraftEntry[];
}

/**
 * Monta o currículo a partir dos números de linha que a IA devolveu. O texto
 * vem sempre do original, e nenhuma linha some: a que ela esqueceu entra junto
 * da anterior. Devolve null se ela esqueceu linhas demais.
 */
export function buildResume(
  answer: AiStructure | undefined,
  aiQuestions: AiQuestion[] | undefined,
  source: StructureSource,
): ResumeDraft | null {
  return new StructureBuilder(answer ?? {}, source).build(aiQuestions);
}

const asList = <T>(value: T[] | undefined): T[] =>
  Array.isArray(value) ? value.filter((item) => item != null) : [];
const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();

class StructureBuilder {
  private readonly taken = new Set<number>();

  constructor(
    private readonly answer: AiStructure,
    private readonly source: StructureSource,
  ) {}

  build(aiQuestions: AiQuestion[] | undefined): ResumeDraft | null {
    const { title, nameAt } = this.readTop();
    const sections = this.readSections();
    const first = Math.min(
      ...sections.flatMap((section) => this.linesOf(section)),
    );
    if (!Number.isFinite(first)) return null;

    const extra = this.placeForgotten(sections, first);
    if (extra === null) return null;

    const pieces = new Map<StoredPiece, Changeable>();
    const stored = sections
      .map((section) => this.print(section, pieces))
      .filter(({ entries }) => entries.length);
    if (extra.length) stored.push(this.extraSection(extra));
    this.jobSkillsFirst(stored);

    return {
      contact: this.printContact(title, first, nameAt),
      sections: stored,
      ...this.chooseItems(pieces, aiQuestions),
    };
  }

  /** Aceita a linha se ela existe e ainda não tem lugar. */
  private take(number: unknown): number | null {
    const index = Number(number) - 1;
    const exists =
      Number.isInteger(index) && index >= 0 && index < this.source.lines.length;
    if (!exists || this.taken.has(index)) return null;
    this.taken.add(index);
    return index;
  }

  private readTop() {
    const { lines, contact } = this.source;
    const { nameLine, titleLine } = this.answer;
    const nameAt = this.take(nameLine);
    const titleAt = Number(titleLine) - 1;
    this.take(titleLine);

    const rest = (index: number) => besidesContact(lines[index] ?? '', contact);
    // Em alguns modelos o cargo vem na mesma linha do nome.
    const besidesName = contact.name && nameAt !== null ? rest(nameAt) : '';
    return {
      nameAt,
      title: (titleAt === nameAt ? besidesName : rest(titleAt)) || besidesName,
    };
  }

  private readSections(): DraftSection[] {
    // Títulos e cabeçalhos antes, para um item não engolir o emprego seguinte.
    const heads = asList(this.answer.sections).map((section) => ({
      section,
      type: SECTION_TYPES.includes(section.type as SectionType)
        ? (section.type as SectionType)
        : ('OTHER' as const),
      titleLine: this.take(section.titleLine),
      heads: asList(section.entries).map((entry) => ({
        entry,
        head: asList(entry.head)
          .filter((line) => !this.isPhrase(line, entry))
          .map((line) => this.take(line))
          .filter((line) => line !== null),
      })),
    }));

    return heads.map(({ type, titleLine, heads }) => ({
      type,
      titleLine,
      entries: heads.map(({ entry, head }) => ({
        ...this.readHead(entry, head),
        head,
        items: asList(entry.items)
          .flatMap((range) => this.readRange(range))
          .filter((lines) => lines.length),
      })),
    }));
  }

  /**
   * A linha que a IA pôs nos dois lugares é uma frase, a não ser que o
   * cabeçalho tenha mesmo o cargo ou o período que ela diz.
   */
  private isPhrase(
    line: number,
    { head, role, period, items }: AiEntry,
  ): boolean {
    const words = (text: string) => ` ${plainWords(text).join(' ')} `;
    const written = words(
      asList(head)
        .map((number) => this.source.lines[number - 1] ?? '')
        .join(' '),
    );
    const isThere = (text?: string) =>
      typeof text === 'string' &&
      Boolean(text.trim()) &&
      written.includes(words(text));
    return (
      !isThere(role) &&
      !isThere(period) &&
      asList(items).some(([start, end = start]) => start <= line && line <= end)
    );
  }

  /** As linhas do trecho, separadas onde começa outro marcador de lista. */
  private readRange(range: number[]): number[][] {
    const [start, end = start] = Array.isArray(range) ? range : [];
    const groups: number[][] = [];
    for (let number = start; number <= end; number++) {
      const line = this.take(number);
      if (line === null) break;
      if (!groups.length || BULLET.test(this.source.lines[line])) {
        groups.push([]);
      }
      groups[groups.length - 1].push(line);
    }
    return groups;
  }

  /** Só vale o que é cópia do cabeçalho; o resto dele também fica. */
  private readHead(
    { org, role, period }: { org?: string; role?: string; period?: string },
    head: number[],
  ): Omit<DraftEntry, 'head' | 'items'> {
    // Uma data pode começar em uma linha e terminar na outra.
    let rest = head.map((line) => this.printLine(line)).join('\n');
    const copy = (wanted?: string): string | null => {
      const words = tidy(typeof wanted === 'string' ? wanted : '');
      if (!words) return null;
      const pattern = words
        .split(' ')
        .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
        .join('\\s+');
      const match = rest.match(
        new RegExp(`(?<![\\p{L}\\d])${pattern}(?![\\p{L}\\d])`, 'iu'),
      );
      if (!match) return null;
      rest = rest.replace(match[0], '\n');
      return tidy(match[0]);
    };

    const found = { period: copy(period), org: copy(org), role: copy(role) };
    const detail =
      rest
        .split(/\s*[|\n]\s*|\s+[–—-]\s+|\s{2,}/)
        .map((part) =>
          tidy(part.replace(/^[\s,;:•·()–—-]+|[\s,;:•·(–—-]+$/g, '')),
        )
        .filter((part) => /[\p{L}\d]/u.test(part))
        .join(' | ') || null;
    if (!found.org && !found.role)
      return { ...found, org: detail, detail: null };
    return { ...found, detail };
  }

  private linesOf({ titleLine, entries }: DraftSection): number[] {
    return [
      ...(titleLine === null ? [] : [titleLine]),
      ...entries.flatMap(({ head, items }) => [...head, ...items.flat()]),
    ];
  }

  /**
   * Dá lugar às linhas esquecidas. Devolve as do topo que não são contato, ou
   * null quando a IA perdeu linhas demais para confiar na divisão dela.
   */
  private placeForgotten(
    sections: DraftSection[],
    first: number,
  ): string[] | null {
    const { lines, contact } = this.source;
    const extra: string[] = [];
    let lost = 0;
    let total = 0;

    lines.forEach((text, line) => {
      if (!text.trim()) return;
      if (line >= first) total++;
      if (this.taken.has(line)) return;

      if (line < first) {
        const rest = besidesContact(text, contact);
        if (rest) extra.push(rest);
        return;
      }
      lost++;
      this.joinPrevious(sections, line);
      this.taken.add(line);
    });
    return lost > total * MAX_LOST_LINES ? null : extra;
  }

  private joinPrevious(sections: DraftSection[], line: number): void {
    const startsItem = BULLET.test(this.source.lines[line]);
    for (let previous = line - 1; previous >= 0; previous--) {
      for (const section of sections) {
        if (section.titleLine === previous) {
          section.entries.unshift({
            org: null,
            role: null,
            period: null,
            detail: null,
            head: [],
            items: [[line]],
          });
          return;
        }
        for (const { head, items } of section.entries) {
          if (head.includes(previous)) {
            items.unshift([line]);
            return;
          }
          const at = items.findIndex((item) => item.includes(previous));
          if (at < 0) continue;
          if (startsItem) items.splice(at + 1, 0, [line]);
          else items[at].push(line);
          return;
        }
      }
    }
  }

  /** A linha como a pessoa escreveu, com o endereço dos links escondidos. */
  private printLine(line: number): string {
    const { lines, contact } = this.source;
    const text = contact.originalLines[line] ?? lines[line];
    const hiddenUrls = contact.links
      .filter((link) => link.line === line)
      .map(({ url }) => shortUrl(url))
      .filter((url) => !text.toLowerCase().includes(url.toLowerCase()));
    return hiddenUrls.length ? `${text} | ${hiddenUrls.join(' | ')}` : text;
  }

  private print(
    section: DraftSection,
    pieces: Map<StoredPiece, Changeable>,
  ): StoredSection {
    const { lines, contact } = this.source;
    const entries = section.entries.map(({ head, items, ...entry }) => ({
      ...entry,
      items: items
        // Contatos já estão no topo do currículo novo.
        .filter((item) =>
          item.some((line) => besidesContact(lines[line], contact)),
        )
        .map((item) => {
          const text = tidy(
            item
              .map((line) => this.printLine(line).trim())
              .join('\n')
              .replace(/(\p{L}-)\n(?=[\p{L}\d])/gu, '$1')
              .replace(BULLET, ''),
          );
          const piece: StoredPiece = { text, itemId: null };
          const isPersonal = item.some(
            (line) => this.printLine(line) !== lines[line],
          );
          if (
            CHANGEABLE.includes(section.type) &&
            !isPersonal &&
            text.length >= MIN_PHRASE
          ) {
            pieces.set(piece, {
              lines: item,
              isProfile: section.type === 'PROFILE',
              scope:
                section.type === 'PROFILE'
                  ? lines.map(tidy).join('\n')
                  : head.map((line) => tidy(lines[line])).join('\n'),
            });
          }
          return piece;
        }),
    }));

    const title =
      section.titleLine === null
        ? null
        : tidy(this.printLine(section.titleLine)) || null;
    return {
      type: section.type,
      title,
      entries: entries.filter(
        ({ org, role, period, items }) => org || role || period || items.length,
      ),
    };
  }

  private extraSection(texts: string[]): StoredSection {
    return {
      type: 'OTHER',
      title: null,
      entries: [
        {
          org: null,
          role: null,
          period: null,
          detail: null,
          items: texts.map((text) => ({ text, itemId: null })),
        },
      ],
    };
  }

  /** Muda só a ordem: nenhuma habilidade entra ou sai. */
  private jobSkillsFirst(sections: StoredSection[]): void {
    const job = plain(this.source.jobDescription ?? '');
    if (!job) return;
    const isWanted = (skill: string) => {
      const name = plain(skill)
        .replace(/\s*\(.*$/, '')
        .replace(/[.;]$/, '')
        .trim();
      return (
        name.length > 1 &&
        new RegExp(
          `(?<![a-z0-9])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9])`,
        ).test(job)
      );
    };

    for (const { entries } of sections.filter(
      ({ type }) => type === 'SKILLS',
    )) {
      for (const { items } of entries) {
        for (const item of items) {
          const [, label, list] = item.text.match(/^([^:]{2,40}:\s*)?(.+)$/s);
          const skills = list.split(/,\s*(?![^(]*\))/);
          if (skills.length < 2) continue;
          const end = list.match(/[.;]$/)?.[0] ?? '';
          skills[skills.length - 1] = skills[skills.length - 1].replace(
            /[.;]$/,
            '',
          );
          item.text =
            (label ?? '') +
            [
              ...skills.filter(isWanted),
              ...skills.filter((skill) => !isWanted(skill)),
            ].join(', ') +
            end;
        }
      }
    }
  }

  private printContact(
    title: string,
    first: number,
    nameAt: number | null,
  ): PrintedContact {
    const { contact, lines } = this.source;
    const named = nameAt === null ? '' : besidesContact(lines[nameAt], contact);
    // Em duas colunas, o contato pode estar depois da primeira seção.
    const topLinks = contact.links.filter(
      ({ line }) =>
        line === null || line < first || !besidesContact(lines[line], contact),
    );
    const seen = new Set<string>();
    return {
      name: contact.name ?? (named || null),
      title: title || null,
      city: contact.city,
      email: contact.email,
      phone: contact.phone,
      links: topLinks
        .map(({ url }) => labelLink(url))
        // Um por rede: o repositório de cada projeto fica no projeto.
        .filter(({ label }) => !seen.has(label) && seen.add(label)),
    };
  }

  /** Mudam o perfil, os trechos fracos e os que têm pergunta. */
  private chooseItems(
    pieces: Map<StoredPiece, Changeable>,
    aiQuestions: AiQuestion[] | undefined,
  ): Pick<ResumeDraft, 'items' | 'questions'> {
    const { jobDescription } = this.source;
    const withLine = (number: unknown) =>
      [...pieces].find(([, piece]) => piece.lines.includes(Number(number) - 1));

    const questions: {
      piece: StoredPiece;
      kind: QuestionKind;
      text: string;
    }[] = [];
    for (const { line, kind, text } of asList(aiQuestions)) {
      const found = withLine(line);
      if (!found || typeof text !== 'string') continue;
      const [piece, { scope }] = found;
      const question = { kind: kind as QuestionKind, text: tidy(text) };
      const problem = questionProblem(
        question,
        piece.text,
        scope,
        jobDescription,
      );
      const repeats = questions.some((other) => other.piece === piece);
      if (problem || repeats || questions.length === MAX_QUESTIONS) continue;
      questions.push({ piece, ...question });
    }

    const weak = asList(this.answer.weakLines)
      .slice(0, MAX_WEAK_LINES)
      .map((line) => withLine(line)?.[0]);
    const items: ItemDraft[] = [];
    for (const [piece, { scope, isProfile }] of pieces) {
      const isChosen =
        isProfile ||
        weak.includes(piece) ||
        questions.some((question) => question.piece === piece);
      if (!isChosen) continue;
      piece.itemId = randomUUID();
      items.push({
        id: piece.itemId,
        originalText: piece.text,
        answerScope: scope,
      });
    }
    return {
      items,
      questions: questions.map(({ piece, kind, text }) => ({
        itemId: piece.itemId,
        kind,
        text,
      })),
    };
  }
}
