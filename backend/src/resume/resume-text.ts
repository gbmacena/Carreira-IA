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

const CITY =
  /(\p{Lu}[\p{L}'. ]{2,40}?)\s*[-,/–(]\s*(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)\b/u;

export const DOCUMENT_TITLE = /^(?:curr[íi]cul(?:o|um)(?: vitae)?|cv|resume)$/i;
const NAME_WORD = /^(?:\p{Lu}[\p{L}'-]*\.?|d[aeo]s?|e)$/u;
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
      'resumo|perfil|contatos?|objetivos?|experiências?|experiencias?|formação|formacao|habilidades|projetos?|dados|sobre|educação|cursos?|idiomas?|competências?|informações|pessoais',
    ].join('|') +
    ')$',
  'iu',
);

export function buildResumeText({ lines, links }: PdfContent): ResumeText {
  const name = findName(lines);
  // Aplicado no texto inteiro porque um rótulo pode estar na linha de cima.
  let hidden = hidePersonalData(lines.join('\n')).split('\n');
  if (name) hidden = hidden.map((line) => hideName(line, name));

  return { original: lines, hidden, contact: findContact(lines, links, name) };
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

/** Na dúvida devolve null, e a linha segue como texto. */
function findName(lines: string[]): string | null {
  const first = lines.find((line) => !DOCUMENT_TITLE.test(line.trim())) ?? '';
  const words = first
    .split(/[\t|•·,]/)[0]
    .trim()
    .split(' ');

  // Em alguns modelos o cargo vem na mesma linha do nome.
  const role = words.findIndex((word) => NOT_A_NAME.test(word));
  const candidate = role < 0 ? words : words.slice(0, role);

  const isName =
    candidate.length >= 2 &&
    candidate.length <= 5 &&
    candidate.every((word) => NAME_WORD.test(word));
  return isName ? candidate.join(' ') : null;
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
