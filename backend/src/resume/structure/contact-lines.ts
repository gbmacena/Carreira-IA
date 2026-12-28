import { plain } from '../facts/plain-text';
import { ResumeLink } from '../resume-content';
import { DOCUMENT_TITLE, HIDDEN_NAME, SourceContact } from '../resume-text';

const HIDDEN = /\[(?:e-mail|link|telefone|CPF|CEP) oculto\]/g;
const LABELS =
  /(?<!\p{L})(?:telefones?|tel|celular|whats?app|e-?mails?|linkedin|github|gitlab|portf[óo]lio|sites?|website|blog|contatos?|cpf|cep|endere[çc]o|cidade|localiza[çc][ãa]o|brasil)(?!\p{L})\s*[:.]?/giu;

const LINK_NAMES: [RegExp, string][] = [
  [/linkedin\.com/, 'LinkedIn'],
  [/github\.com/, 'GitHub'],
  [/gitlab\.com/, 'GitLab'],
  [/behance\.net/, 'Behance'],
  [/dribbble\.com/, 'Dribbble'],
  [/medium\.com/, 'Medium'],
  [/instagram\.com/, 'Instagram'],
  [/lattes\.cnpq/, 'Lattes'],
];

export const shortUrl = (url: string): string =>
  url.replace(/^https?:\/\/(?:www\.)?/i, '').replace(/\/$/, '');

export function labelLink(url: string): ResumeLink {
  const known = LINK_NAMES.find(([host]) => host.test(url.toLowerCase()));
  return { label: known?.[1] ?? shortUrl(url), url };
}

/** O que a linha diz além de nome, cidade e contatos. */
export function besidesContact(line: string, contact: SourceContact): string {
  let text = line.replace(HIDDEN, ' ').split(HIDDEN_NAME).join(' ');
  if (contact.city) {
    const [name, state] = contact.city.split(', ');
    const at = plain(text).indexOf(plain(name));
    if (at >= 0) {
      const after = text
        .slice(at + name.length)
        .replace(new RegExp(`^[\\s,/(–-]*${state}(?!\\p{L})\\)?`, 'u'), '');
      text = `${text.slice(0, at)} ${after}`;
    }
  }
  text = text
    .replace(LABELS, ' ')
    .replace(/\s+/g, ' ')
    .replace(/(?:\s*[|•·,;:/()–—-]\s*){2,}/g, ' | ')
    .replace(/^[\s|•·,;:/()–—-]+|[\s|•·,;:/(–—-]+$/g, '');
  return DOCUMENT_TITLE.test(text) || !/\p{L}{2}|\d/u.test(text) ? '' : text;
}
