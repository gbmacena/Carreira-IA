import { plain } from './facts/plain-text';
import { hidePersonalData, PersonalData } from './hide-personal-data';
import type { PdfContent } from './pdf-reader.worker';

/** Sai do currículo original e nunca vai para a IA. */
export interface ResumeContact {
  name: string | null;
  city: string | null;
  email: string | null;
  phone: string | null;
  /** `line` é a linha do texto em que o link está. */
  links: { url: string; line: number | null }[];
}

export interface ResumeText {
  /** Linhas como estão no PDF. */
  original: string[];
  /** As mesmas linhas, com o mesmo índice, sem nome, contatos e documentos. */
  hidden: string[];
  contact: ResumeContact;
}

/** O que fica no banco até a leitura terminar, junto com as linhas ocultas. */
export interface SourceContact extends ResumeContact {
  /** Como eram as linhas em que algo foi escondido, pelo número. */
  originalLines: Record<number, string>;
}

export const HIDDEN_NAME = '[nome oculto]';
// O contato fica no começo; em duas colunas, pode vir depois de um título.
const HEADER_LINES = 12;
const MAX_LINKS = 30;

// "COREN-RJ" e "OAB/SP" são registros, não cidades.
const CITY =
  /(\p{Lu}[\p{L}'. ]{2,40}?)(?<!\b(?:COREN|CRM|CREA|CAU|OAB|CRC|CRO|CRP|CRF|CRA|CREF|CRECI|CREFITO|DETRAN))\s*[-,/–(]\s*(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)\b/u;

export const DOCUMENT_TITLE = /^(?:curr[íi]cul(?:o|um)(?: vitae)?|cv|resume)$/i;
const NAME_WORD = /^(?:\p{Lu}[\p{L}'’-]*\.?|d[aeo]s?|e)$/u;
const LINKING_WORD = /^(?:d[aeo]s?|e)$/i;
const MAX_NAME_WORDS = 9;
const NAME_LABEL = /^nome(?: completo)?\s*:\s*/i;
const NOT_A_NAME = new RegExp(
  '^(?:' +
    [
      // cargos
      '(?:desenvolv|programad|engenheir|analist|arquitet|cientist|especialist|consult|coorden|supervis)\\p{L}*',
      '(?:enfermeir|técnic|tecnic|assistent|auxiliar|atendent|vendedor|gerent|diretor|professor|estagiári|estagiari)\\p{L}*',
      '(?:administrad|advogad|contador|médic|medic|psicólog|recepcionist|operad|motorist|design|recrutad)\\p{L}*',
      'developer|engineer|software|full|front|back|frontend|backend|fullstack|devops|tech|lead|product|data|web|mobile|ux|ui|qa',
      'júnior|junior|pleno|sênior|senior|estágio|estagio|trainee|profissional',
      // títulos de seção
      'rua|avenida|av|travessa|bairro|brasileir[oa]|solteir[oa]|casad[oa]|divorciad[oa]|anos|disponível|disponivel',
      'resumo|perfil|contatos?|objetivos?|experiências?|experiencias?|formação|formacao|habilidades|projetos?|dados|sobre|educação|cursos?|idiomas?|competências?|informações|pessoais',
    ].join('|') +
    ')$',
  'iu',
);

export function buildResumeText({ lines, links }: PdfContent): ResumeText {
  const name = findName(lines);
  // Aplicado no texto inteiro porque um rótulo pode estar na linha de cima.
  let hidden = hidePersonalData(lines.join('\n')).split('\n');
  for (const { line, text } of name?.parts ?? []) {
    hidden[line] = hideName(hidden[line], text);
  }
  if (name) hidden = hidden.map((line) => hideName(line, name.full));

  const contact = findContact(lines, links, name?.full ?? null);
  return { original: lines, hidden, contact };
}

export function sourceContact({
  original,
  hidden,
  contact,
}: ResumeText): SourceContact {
  const changed = original
    .map((line, index) => [index, line] as const)
    .filter(([index, line]) => hidden[index] !== line);
  return { ...contact, originalLines: Object.fromEntries(changed) };
}

interface FoundName {
  full: string;
  /** O nome pode estar em duas linhas. */
  parts: { line: number; text: string }[];
}

/** Na dúvida devolve null, e a linha segue como texto. */
function findName(lines: string[]): FoundName | null {
  const labelled = lines
    .slice(0, HEADER_LINES)
    .findIndex((line) => NAME_LABEL.test(line.trim()));
  const at =
    labelled >= 0
      ? labelled
      : lines.findIndex(
          (line) => line.trim() && !DOCUMENT_TITLE.test(line.trim()),
        );
  if (at < 0) return null;

  const { words, isWhole } = nameWords(
    lines[at].trim().replace(NAME_LABEL, ''),
  );
  const email = lines
    .join(' ')
    .match(/[\w.+-]+(?=@)/)?.[0]
    .toLowerCase();
  const inEmail = (list: string[]) =>
    list.some(
      (word) =>
        word.length > 2 &&
        !LINKING_WORD.test(word) &&
        email?.includes(plain(word)),
    );
  // Em minúsculas, só com prova: o rótulo "Nome:" ou a palavra no e-mail.
  const isTrusted = labelled >= 0 || inEmail(words);
  const looksLikeName = (list: string[]) =>
    list.length > 0 &&
    list.length <= MAX_NAME_WORDS &&
    list.every((word) =>
      isTrusted ? /^\p{L}[\p{L}'’-]*\.?$/u.test(word) : NAME_WORD.test(word),
    );
  if (!looksLikeName(words)) return null;

  const parts = [{ line: at, text: words.join(' ') }];
  const next = nameWords(lines[at + 1]?.trim() ?? '');
  const continues =
    isWhole &&
    next.isWhole &&
    looksLikeName(next.words) &&
    (LINKING_WORD.test(words[words.length - 1]) ||
      LINKING_WORD.test(next.words[0]) ||
      inEmail(next.words) ||
      (words.length === 1 && next.words.length <= 4 && isTrusted));
  if (continues) parts.push({ line: at + 1, text: next.words.join(' ') });

  const full = parts.map(({ text }) => text).join(' ');
  return full.includes(' ') ? { full, parts } : null;
}

/** As palavras antes do cargo, do contato ou do traço. */
function nameWords(line: string): { words: string[]; isWhole: boolean } {
  const [first] = line.split(/[\t|•·,;:/(]|\s[–—-]\s/);
  const words = first.trim().split(/\s+/).filter(Boolean);
  const role = words.findIndex((word) => NOT_A_NAME.test(word));
  return {
    words: role < 0 ? words : words.slice(0, role),
    isWhole: role < 0 && first === line,
  };
}

function hideName(line: string, name: string): string {
  const at = line.toLocaleLowerCase('pt-BR').indexOf(name.toLowerCase());
  return at < 0
    ? line
    : line.slice(0, at) + HIDDEN_NAME + line.slice(at + name.length);
}

function findContact(
  lines: string[],
  pdfLinks: PdfContent['links'],
  name: string | null,
): ResumeContact {
  const linked = (scheme: string) =>
    pdfLinks
      .find(({ url }) => url.toLowerCase().startsWith(scheme))
      ?.url.slice(scheme.length)
      .split('?')[0];
  const city = lines.slice(0, HEADER_LINES).join('\n').match(CITY);

  const found: { kind: PersonalData; value: string; line: number }[] = [];
  lines.forEach((text, line) =>
    hidePersonalData(text, (kind, value) => found.push({ kind, value, line })),
  );
  const first = (wanted: PersonalData) =>
    found.find(({ kind }) => kind === wanted)?.value;

  const links = [
    ...pdfLinks.filter(({ url }) => /^https?:/i.test(url)),
    ...found
      .filter(({ kind }) => kind === 'link')
      .map(({ value, line }) => ({
        url: /^https?:/i.test(value) ? value : `https://${value}`,
        line,
      })),
  ];

  return {
    name,
    city: city ? `${city[1].trim()}, ${city[2]}` : null,
    email: first('e-mail') ?? linked('mailto:') ?? null,
    phone: first('telefone') ?? linked('tel:') ?? null,
    links: links
      .filter(
        ({ url }, index) =>
          links.findIndex((other) => sameUrl(other.url, url)) === index,
      )
      .slice(0, MAX_LINKS),
  };
}

function sameUrl(a: string, b: string): boolean {
  const simple = (url: string) =>
    url
      .toLowerCase()
      .replace(/^https?:\/\/(?:www\.)?/, '')
      .replace(/\/$/, '');
  return simple(a) === simple(b);
}
