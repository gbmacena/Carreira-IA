// Quem hospeda sites pessoais e perfis. Site com outro endereço só é
// reconhecido com http, www ou um rótulo como "Site:", para não apagar nomes
// como Node.js, ASP.NET ou o da empresa em que a pessoa trabalhou.
const PROFILE_HOSTS =
  '(?:linkedin|github|gitlab|behance|dribbble|medium|instagram|lattes\\.cnpq)\\.(?:com|br|net)';
const PERSONAL_HOSTS =
  '(?:github\\.io|gitlab\\.io|vercel\\.app|netlify\\.app|dev|me)';
const URL_REST = '[^\\s|,;()]*';

export type PersonalData = 'e-mail' | 'link' | 'telefone' | 'CPF' | 'CEP';

const RULES: [RegExp, PersonalData][] = [
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, 'e-mail'],
  [new RegExp(`(?:https?://|www\\.)${URL_REST}`, 'gi'), 'link'],
  [new RegExp(`(?:[\\w-]+\\.)*${PROFILE_HOSTS}/${URL_REST}`, 'gi'), 'link'],
  [
    new RegExp(`\\b[a-z0-9-]+\\.${PERSONAL_HOSTS}\\b(?:/${URL_REST})?`, 'g'),
    'link',
  ],
  [
    /(?<=(?:site|website|blog|portf[óo]lio)\s*:\s*)[\w-]+(?:\.[\w-]+)+[^\s|,;()]*/gi,
    'link',
  ],
  [/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b|(?<=CPF\D{0,5})\d{9}-?\d{2}\b/gi, 'CPF'],
  [
    new RegExp(
      [
        // +55 (11) 98765-4321 e números de outros países
        '\\+\\d{1,3}[ .-]?\\(?\\d{2,3}\\)?[ .-]?\\d{3,5}[ .-]?\\d{3,4}\\b',
        // (11) 98765-4321 ou (11) 3456-7890
        '\\(0?[1-9][1-9]\\) ?9? ?\\d{4}[ .-]?\\d{4}\\b',
        // 11 98765-4321 ou 11987654321
        '\\b[1-9][1-9][ .-]?9 ?\\d{4}[ .-]?\\d{4}\\b',
        // 11 3456-7890, sem confundir com 2019-2021
        '\\b[1-9][1-9][ .-](?!20)[2-5]\\d{3}-\\d{4}\\b',
        // 98765-4321
        '\\b9\\d{4}-\\d{4}\\b',
      ].join('|'),
      'g',
    ),
    'telefone',
  ],
  [/\b\d{2}\.?\d{3}-\d{3}\b|(?<=CEP\D{0,5})\d{8}\b/gi, 'CEP'],
];

/**
 * Tira contato e documento do currículo antes de mandar para a IA. `onHide`
 * recebe cada dado retirado. Não muda a quantidade de linhas.
 */
export function hidePersonalData(
  text: string,
  onHide?: (kind: PersonalData, value: string) => void,
): string {
  return RULES.reduce(
    (result, [pattern, kind]) =>
      result.replace(pattern, (value) => {
        onHide?.(kind, value);
        return `[${kind} oculto]`;
      }),
    text,
  );
}
