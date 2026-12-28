import { ResumeTemplate } from '@prisma/client';
import {
  PrintedContact,
  ResumeContent,
  ResumeEntry,
  ResumeSection,
  SectionType,
} from '../resume-content';
import { experienceMonths } from './experience-time';
import { Run, TextStyle } from './text-lines';

/** Um pedaço da página, ainda sem quebra de linha. */
export interface Part {
  left: Run[];
  /** Período, encostado na margem direita. */
  right?: Run[];
  align?: 'center' | 'justify';
  lineHeight: number;
  before?: number;
  after?: number;
  bullet?: { indent: number };
  keepWithNext?: boolean;
  /** Anda colado na parte anterior: juntas, formam um bloco só. */
  joinPrevious?: boolean;
  separator?: { padding: number };
  /** Traço embaixo do texto. */
  underline?: { gap: number; width: number; color: string };
  /** Faixa de cor atrás do texto. */
  band?: { paddingX: number; paddingY: number; color: string };
}

export interface TemplateDesign {
  fonts: { regular: string; bold: string; italic: string };
  /** Altura acima e abaixo da linha de base, em proporção ao tamanho. */
  metrics: { ascent: number; descent: number };
  margin: { x: number; y: number };
  separatorColor: string;
  /** Tamanhos do texto, do preferido ao menor aceito. */
  sizes: number[];
  build: (content: ResumeContent, size: number) => Part[];
}

const MM = 72 / 25.4;
const BLACK = '#000000';
const BLUE = '#1f3a4d';

const run = (text: string, style: TextStyle, link?: string): Run => ({
  text,
  style,
  link,
});

const COMMON_WORDS = 'de|da|do|e|a|o|em|no|na|por|para|com|ou|até|que';
const NUMBER_WITH_UNIT = new RegExp(
  '(?<![\\p{L}\\d.,/-])(?:' +
    'R\\$\\s?\\d[\\d.,]*\\d?(?:\\s(?:mil|milhão|milhões))?' +
    '|\\d[\\d.,]*\\s?%' +
    `|\\d[\\d.,]*\\s(?:(?:mil|milhões)\\s)?(?!(?:${COMMON_WORDS})\\b)\\p{Ll}{2,}` +
    ')',
  'gu',
);

/** Trechos escolhidos em negrito; sem eles, os números com unidade. */
function emphasize(
  { text, strong }: { text: string; strong?: string[] },
  regular: TextStyle,
  bold: TextStyle,
): Run[] {
  const wanted = strong?.filter((part) => part && text.includes(part)) ?? [];
  const parts = wanted.length ? wanted : (text.match(NUMBER_WITH_UNIT) ?? []);

  const runs: Run[] = [];
  let at = 0;
  for (const part of [...parts].sort(
    (a, b) => text.indexOf(a, at) - text.indexOf(b, at),
  )) {
    const start = text.indexOf(part, at);
    if (start < 0) continue;
    runs.push(run(text.slice(at, start), regular), run(part, bold));
    at = start + part.length;
  }
  runs.push(run(text.slice(at), regular));
  return runs.filter((piece) => piece.text);
}

/** "Linguagens: TypeScript, Python" ganha o rótulo em negrito. */
function labelled(text: string, regular: TextStyle, bold: TextStyle): Run[] {
  const [, label, rest] = text.match(/^([^:]{2,40}:)(\s.+)$/s) ?? [];
  return label ? [run(label, bold), run(rest, regular)] : [run(text, regular)];
}

function contactRuns(
  contact: PrintedContact,
  style: TextStyle,
  separator: string,
): Run[] {
  const parts: Run[] = [
    contact.city && run(contact.city, style),
    contact.phone && run(contact.phone, style),
    contact.email &&
      run(contact.email, style, `mailto:${encodeURI(contact.email)}`),
    ...contact.links.map(({ label, url }) => run(label, style, url)),
  ].filter(Boolean);

  return parts.flatMap((part, index) => [
    { ...part, whole: true },
    ...(index < parts.length - 1
      ? [{ ...run(separator, style), whole: true }]
      : []),
  ]);
}

const pieces = (values: (string | null)[]) => values.filter(Boolean);

/** Lista corrida vira uma linha: "React", "Node" → "React, Node". */
function asLines(section: ResumeSection): string[] {
  const texts = section.entries.flatMap(
    ({ org, role, detail, period, items }) =>
      pieces([
        pieces([role, org, detail, period]).join(', '),
        ...items.map(({ text }) => text),
      ]),
  );
  const isList =
    texts.length > 1 &&
    texts.every((text) => text.length <= 40 && !text.includes(':'));
  return isList
    ? [texts.map((text) => text.replace(/[;,.]$/, '')).join(', ')]
    : texts;
}

const byType = (sections: ResumeSection[], ...types: SectionType[]) =>
  types.flatMap((type) => sections.filter((section) => section.type === type));

function educationTitle(sections: ResumeSection[]): string {
  const has = (type: SectionType) => byType(sections, type).length > 0;
  const study = has('EDUCATION') ? 'Formação' : 'Cursos';
  if (!has('EDUCATION') && !has('COURSES')) return 'Idiomas';
  return has('LANGUAGES') ? `${study} e idiomas` : study;
}

const withoutLabel = (text: string) => text.replace(/^idiomas?:\s*/i, '');

/** O que muda de um visual para o outro; a ordem das partes é comum. */
interface Pieces {
  title: (text: string) => Part;
  paragraph: (runs: Run[]) => Part;
  line: (runs: Run[]) => Part;
  bullet: (runs: Run[]) => Part;
  entryHead: (
    entry: ResumeEntry,
    type: SectionType,
    isFirst: boolean,
  ) => Part[];
  study: (entry: ResumeEntry) => Part[];
  regular: TextStyle;
  bold: TextStyle;
}

const hasText = ({ org, role, period, detail }: ResumeEntry) =>
  Boolean(org || role || period || detail);

function sectionParts(section: ResumeSection, name: string, p: Pieces): Part[] {
  const body = section.entries.flatMap((entry, index) => {
    const hasHead = hasText(entry);
    const head = hasHead ? p.entryHead(entry, section.type, index === 0) : [];
    // O cabeçalho só precisa de companhia se tiver itens.
    if (!entry.items.length && head.length) {
      head[head.length - 1].keepWithNext = false;
    }
    const alone = !hasHead && entry.items.length === 1;
    return [
      ...head,
      ...entry.items.map((item) => {
        const runs = emphasize(item, p.regular, p.bold);
        return alone ? p.paragraph(runs) : p.bullet(runs);
      }),
    ];
  });
  return body.length ? [p.title(name), ...body] : [];
}

function profileParts(sections: ResumeSection[], name: string, p: Pieces) {
  const text = byType(sections, 'PROFILE').flatMap(({ entries }) =>
    entries.flatMap(({ org, role, detail, period, items }) => [
      ...pieces([org, role, detail, period]).map((head) => ({ text: head })),
      ...items,
    ]),
  );
  if (!text.length) return [];
  return [
    ...(name ? [p.title(name)] : []),
    ...text.map((item) => p.paragraph(emphasize(item, p.regular, p.bold))),
  ];
}

function skillParts(sections: ResumeSection[], p: Pieces): Part[] {
  const lines = byType(sections, 'SKILLS').flatMap(asLines);
  if (!lines.length) return [];
  return [
    p.title('Habilidades'),
    ...lines.map((text) => p.line(labelled(text, p.regular, p.bold))),
  ];
}

function studyParts(sections: ResumeSection[], p: Pieces): Part[] {
  return byType(sections, 'EDUCATION', 'COURSES').flatMap(({ entries }) =>
    entries.flatMap((entry) => [
      ...(hasText(entry) ? p.study(entry) : []),
      ...entry.items.map(({ text }) => p.line([run(text, p.regular)])),
    ]),
  );
}

const languageText = (sections: ResumeSection[]) =>
  byType(sections, 'LANGUAGES').flatMap(asLines).map(withoutLabel).join(', ');

/** Formação, cursos e idiomas em uma seção só. */
function studyAndLanguages(sections: ResumeSection[], p: Pieces): Part[] {
  const study = studyParts(sections, p);
  const languages = languageText(sections);
  if (languages) {
    study.push(
      p.line(
        study.length
          ? [run('Idiomas:', p.bold), run(` ${languages}`, p.regular)]
          : [run(languages, p.regular)],
      ),
    );
  }
  return study.length ? [p.title(educationTitle(sections)), ...study] : [];
}

const jobParts = (sections: ResumeSection[], name: string, p: Pieces) =>
  byType(sections, 'EXPERIENCE').flatMap((s) => sectionParts(s, name, p));
const projectParts = (sections: ResumeSection[], p: Pieces) =>
  byType(sections, 'PROJECTS').flatMap((s) => sectionParts(s, 'Projetos', p));
const otherParts = (sections: ResumeSection[], p: Pieces) =>
  byType(sections, 'OTHER').flatMap((s) =>
    sectionParts(s, sentenceCase(s.title) || 'Outras informações', p),
  );

/** Título todo em maiúsculas destoaria dos outros da página. */
function sentenceCase(title: string | null): string {
  const text = title?.trim().replace(/:$/, '') ?? '';
  if (!text || text !== text.toUpperCase()) return text;
  return text[0] + text.slice(1).toLocaleLowerCase('pt-BR');
}

const lowerFirst = (text: string) =>
  /^\p{Lu}\p{Ll}/u.test(text) ? text[0].toLowerCase() + text.slice(1) : text;

const classic: TemplateDesign = {
  fonts: {
    regular: 'LiberationSans-Regular',
    bold: 'LiberationSans-Bold',
    italic: 'LiberationSans-Italic',
  },
  metrics: { ascent: 0.905, descent: 0.212 },
  margin: { x: 22.75 * MM, y: 17 * MM },
  separatorColor: BLACK,
  sizes: [10.5],
  build: ({ contact, sections }, size) => {
    const lineHeight = size * 1.36;
    const regular: TextStyle = { font: 'regular', size };
    const bold: TextStyle = { font: 'bold', size };
    const italic: TextStyle = { font: 'italic', size };
    const small: TextStyle = { font: 'regular', size: 9.5 };
    const period: TextStyle = { font: 'italic', size: 9.5, color: '#333333' };

    const p: Pieces = {
      regular,
      bold,
      title: (text) => ({
        left: [
          run(text.toLocaleUpperCase('pt-BR'), {
            font: 'bold',
            size: 11,
            letterSpacing: 0.5,
          }),
        ],
        lineHeight: 11 * 1.36,
        before: 13,
        after: 5,
        underline: { gap: 3, width: 0.75, color: BLACK },
        keepWithNext: true,
      }),
      paragraph: (left) => ({ left, lineHeight, align: 'justify', after: 3 }),
      line: (left) => ({ left, lineHeight, after: 3 }),
      bullet: (left) => ({
        left,
        lineHeight,
        after: 2.2,
        bullet: { indent: 13.5 },
      }),
      entryHead: (entry, _, isFirst) => {
        const second = pieces([entry.org && entry.role, entry.detail]);
        return [
          {
            left: [run(entry.org || entry.role || '', bold)],
            right: entry.period && [run(entry.period, period)],
            lineHeight,
            before: isFirst ? 0 : 9,
            after: 2,
            keepWithNext: true,
          },
          ...(second.length
            ? [
                {
                  left: [run(second.join(' | '), italic)],
                  lineHeight,
                  after: 2,
                  keepWithNext: true,
                  joinPrevious: true,
                },
              ]
            : []),
        ];
      },
      study: ({ org, role, detail, period }) => {
        const [first, ...rest] = pieces([role, org, detail, period]);
        return [
          {
            left: [
              run(first, bold),
              ...rest.map((text) => run(` | ${text}`, regular)),
            ],
            lineHeight,
            after: 3,
          },
        ];
      },
    };

    const contacts = contactRuns(contact, small, ' | ');
    const header: Part[] = [
      contact.name && {
        left: [
          run(contact.name.toLocaleUpperCase('pt-BR'), {
            font: 'bold',
            size: 20,
            letterSpacing: 0.5,
          }),
        ],
        lineHeight: 23,
      },
      contact.title && {
        left: [run(contact.title, { font: 'regular', size: 11 })],
        lineHeight: 11 * 1.36,
        before: 4,
      },
      contacts.length && { left: contacts, lineHeight: 9.5 * 1.36, before: 4 },
    ]
      .filter(Boolean)
      .map((part) => ({ ...part, align: 'center' as const }));
    if (header.length) {
      header[header.length - 1].underline = {
        gap: 9,
        width: 0.75,
        color: BLACK,
      };
    }

    return [
      ...header,
      ...profileParts(sections, 'Resumo profissional', p),
      ...skillParts(sections, p),
      ...jobParts(sections, 'Experiência profissional', p),
      ...projectParts(sections, p),
      ...studyAndLanguages(sections, p),
      ...otherParts(sections, p),
    ];
  },
};

const compact: TemplateDesign = {
  fonts: {
    regular: 'Carlito-Regular',
    bold: 'Carlito-Bold',
    italic: 'Carlito-Italic',
  },
  metrics: { ascent: 0.952, descent: 0.269 },
  margin: { x: 16 * MM, y: 12 * MM },
  separatorColor: BLACK,
  sizes: [10, 9.5, 9],
  build: ({ contact, sections }, size) => {
    const lineHeight = size * 1.2;
    const regular: TextStyle = { font: 'regular', size };
    const bold: TextStyle = { font: 'bold', size };
    const grey: TextStyle = { font: 'regular', size, color: '#222222' };

    const p: Pieces = {
      regular,
      bold,
      title: (text) => ({
        left: [run(text, { font: 'bold', size: size * 1.1 })],
        lineHeight: size * 1.32,
        before: 8,
        after: 4,
        band: { paddingX: 5, paddingY: 1.6, color: '#ececec' },
        keepWithNext: true,
      }),
      paragraph: (left) => ({ left, lineHeight, after: 1 }),
      line: (left) => ({ left, lineHeight, after: 1 }),
      bullet: (left) => ({
        left,
        lineHeight,
        after: 0.8,
        bullet: { indent: 11 },
      }),
      entryHead: ({ org, role, detail, period }, type, isFirst) => {
        const [first, ...rest] =
          type === 'PROJECTS'
            ? pieces([org, role && lowerFirst(role), detail])
            : pieces([role, org, detail]);
        return [
          {
            left: [
              run(first ?? '', bold),
              ...rest.map((text) => run(`, ${text}`, regular)),
            ],
            right: period && [run(period, regular)],
            lineHeight,
            before: isFirst ? 0 : 5,
            after: 0.5,
            keepWithNext: true,
          },
        ];
      },
      study: ({ org, role, detail, period }) => {
        const [first, ...rest] = pieces([role, org, detail, period]);
        return [
          {
            left: [
              run(first, bold),
              ...rest.map((text) => run(`, ${text}`, regular)),
            ],
            lineHeight,
            after: 1,
          },
        ];
      },
    };

    const contacts = contactRuns(contact, grey, ' · ');
    const names = [
      contact.name && run(contact.name, { font: 'bold', size: size * 2.1 }),
      contact.title &&
        run(`${contact.name ? '  ' : ''}${contact.title}`, {
          font: 'regular',
          size: size * 1.25,
        }),
    ].filter(Boolean);
    const newcomer = experienceMonths(byType(sections, 'EXPERIENCE')) < 12;
    const jobs = jobParts(sections, 'Experiência', p);
    const projects = projectParts(sections, p);

    return [
      ...(names.length ? [{ left: names, lineHeight: size * 2.2 }] : []),
      ...(contacts.length ? [{ left: contacts, lineHeight, before: 3 }] : []),
      ...profileParts(sections, '', p).map((part, index) =>
        index ? part : { ...part, before: 7 },
      ),
      ...skillParts(sections, p),
      ...(newcomer ? [...projects, ...jobs] : [...jobs, ...projects]),
      ...studyAndLanguages(sections, p),
      ...otherParts(sections, p),
    ];
  },
};

const detailed: TemplateDesign = {
  fonts: {
    regular: 'PT_Serif-Web-Regular',
    bold: 'PT_Serif-Web-Bold',
    italic: 'PT_Serif-Web-Italic',
  },
  metrics: { ascent: 1.039, descent: 0.286 },
  margin: { x: 22 * MM, y: 19 * MM },
  separatorColor: '#b8c2c9',
  sizes: [10.25],
  build: ({ contact, sections }, size) => {
    const lineHeight = size * 1.45;
    const regular: TextStyle = { font: 'regular', size };
    const bold: TextStyle = { font: 'bold', size };
    const italic: TextStyle = { font: 'italic', size };
    const small: TextStyle = { font: 'regular', size: 9.5 };

    const p: Pieces = {
      regular,
      bold,
      title: (text) => ({
        left: [run(text, { font: 'bold', size: 14, color: BLUE })],
        lineHeight: 16.8,
        before: 17,
        after: 6,
        keepWithNext: true,
      }),
      paragraph: (left) => ({ left, lineHeight, after: 4 }),
      line: (left) => ({ left, lineHeight, after: 4 }),
      bullet: (left) => ({
        left,
        lineHeight,
        after: 3.5,
        bullet: { indent: 14 },
      }),
      entryHead: ({ org, role, detail, period }, type, isFirst) => {
        const [first, ...rest] =
          type === 'PROJECTS'
            ? pieces([org, role, detail])
            : pieces([role, org, detail]);
        const date = period && [run(period, regular)];
        return [
          {
            left: [run(first ?? '', { font: 'bold', size: 11.5 })],
            // Sem segunda linha, a data não fica sozinha embaixo do nome.
            right: rest.length ? null : date,
            lineHeight: 11.5 * 1.3,
            before: isFirst ? 0 : 10,
            separator: isFirst ? undefined : { padding: 9 },
            after: 4,
            keepWithNext: true,
          },
          ...(rest.length
            ? [
                {
                  left: [run(rest.join(' | '), italic)],
                  right: date,
                  lineHeight,
                  after: 4,
                  keepWithNext: true,
                  joinPrevious: true,
                },
              ]
            : []),
        ];
      },
      study: ({ org, role, detail, period }) => {
        const [first, ...rest] = pieces([role, org]);
        const second = pieces([...rest, detail]).join(' | ');
        return [
          {
            left: [run(first ?? period, bold)],
            lineHeight,
            after: 4,
          },
          ...(second || (first && period)
            ? [
                {
                  left: [
                    ...(second ? [run(second, italic)] : []),
                    ...(first && period
                      ? [run(`${second ? ', ' : ''}${period}`, regular)]
                      : []),
                  ],
                  lineHeight,
                  after: 4,
                  joinPrevious: true,
                },
              ]
            : []),
        ];
      },
    };

    const contacts = contactRuns(contact, small, '  |  ');
    const header: Part[] = [
      contact.name && {
        left: [run(contact.name, { font: 'bold', size: 25, color: BLUE })],
        lineHeight: 27.5,
      },
      contact.title && {
        left: [run(contact.title, { font: 'regular', size: 13 })],
        lineHeight: 13 * 1.45,
        before: 2,
      },
      contacts.length && { left: contacts, lineHeight: 9.5 * 1.45, before: 7 },
    ].filter(Boolean);
    if (header.length) {
      header[header.length - 1].underline = {
        gap: 10,
        width: 2.25,
        color: BLUE,
      };
    }

    const study = studyParts(sections, p);
    const languages = languageText(sections);
    const studySections = byType(sections, 'EDUCATION', 'COURSES');
    return [
      ...header,
      ...profileParts(sections, 'Perfil', p),
      ...jobParts(sections, 'Experiência profissional', p),
      ...projectParts(sections, p),
      ...skillParts(sections, p),
      ...(study.length
        ? [p.title(educationTitle(studySections)), ...study]
        : []),
      ...(languages
        ? [p.title('Idiomas'), p.paragraph([run(languages, regular)])]
        : []),
      ...otherParts(sections, p),
    ];
  },
};

export const TEMPLATES: Record<ResumeTemplate, TemplateDesign> = {
  CLASSIC: classic,
  COMPACT: compact,
  DETAILED: detailed,
};
