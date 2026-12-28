import { plain, plainWords, singular } from './plain-text';

/** Ferramentas que muita gente escreve em minúsculas. */
const TOOLS = new Set(
  (
    'javascript typescript node.js react next.js nestjs vue.js nuxt angular svelte jquery express fastify ' +
    'docker kubernetes terraform ansible jenkins kafka rabbitmq redis bullmq postgresql mongodb mysql mariadb sqlite oracle ' +
    'elasticsearch dynamodb firebase supabase cassandra python java kotlin swift php ruby rust golang scala elixir perl cobol ' +
    'aws azure gcp heroku vercel linux nginx apache git github gitlab bitbucket graphql grpc prisma sequelize typeorm hibernate ' +
    'django flask fastapi laravel rails spring flutter jest cypress selenium playwright vitest junit postman swagger ' +
    'sql nosql html css sass tailwind bootstrap webpack vite figma photoshop illustrator canva excel powerpoint tableau ' +
    'looker qlik metabase airflow spark hadoop pandas numpy tensorflow pytorch jira trello notion asana sap totvs protheus ' +
    'salesforce hubspot zendesk wordpress shopify grafana prometheus datadog splunk zabbix scrum kanban itil'
  ).split(' '),
);
const TOOL_PHRASES = [
  'power bi',
  'power automate',
  'google sheets',
  'google analytics',
  'google ads',
  'react native',
  'spring boot',
  'ruby on rails',
  'machine learning',
  'github actions',
  'after effects',
  'active directory',
];
const SAME: Record<string, string> = {
  js: 'javascript',
  ts: 'typescript',
  node: 'node.js',
  nodejs: 'node.js',
  postgres: 'postgresql',
  postgre: 'postgresql',
  k8s: 'kubernetes',
  vue: 'vue.js',
  vuejs: 'vue.js',
  nextjs: 'next.js',
  next: 'next.js',
  reactjs: 'react',
  'react.js': 'react',
  mongo: 'mongodb',
  nest: 'nestjs',
  'nest.js': 'nestjs',
  go: 'golang',
};
const SMALL_WORDS = new Set('de da do das dos e em a o para'.split(' '));

const LOOKS_TECHNICAL =
  /[a-z][A-Z]|[A-Z]{2,}|[A-Za-z][+#]|[A-Za-z]-?\d|\d[A-Za-z]{2}|\.[a-z]{2}/;
// "Resultado: Reduzi o prazo": depois de dois-pontos, verbo não é nome.
const PAST_VERB = /(?:ei|i|ou|ava|ia)$/;

const canonical = (word: string): string => {
  const simple = plain(word).replace(/[.,;:]+$/, '');
  return SAME[simple] ?? simple;
};

const spellOut = (text: string): string =>
  text
    .replace(/integração contínua/gi, 'CI')
    .replace(/entrega contínua/gi, 'CD');

export const isTool = (name: string): boolean =>
  TOOLS.has(name) || TOOL_PHRASES.includes(name);

/** O que afirma algo verificável: tecnologia, sigla, empresa, nome próprio. */
export function findNames(text: string): Set<string> {
  const names = new Set<string>();
  const simple = plain(text);
  for (const phrase of TOOL_PHRASES) {
    if (simple.includes(phrase)) names.add(phrase);
  }

  for (const sentence of spellOut(text).split(/(?<=[.!?])\s+|\n/)) {
    let isFirst = true;
    let afterColon = false;
    for (const token of sentence.split(/[\s,;()|]+|\/(?=[A-Za-z])/)) {
      const word = token.replace(/^[^\p{L}\p{N}.]+|[^\p{L}\p{N}+#%]+$/gu, '');
      if (!/[\p{L}\p{N}]/u.test(word)) continue;

      const name = canonical(word);
      const isProper =
        /^\p{Lu}/u.test(word) &&
        !isFirst &&
        !(afterColon && PAST_VERB.test(name));
      const isTechnical =
        LOOKS_TECHNICAL.test(word) && !/^[\d.,%]+$/.test(word);
      if (isProper || isTechnical || TOOLS.has(name)) names.add(name);
      isFirst = false;
      afterColon = token.endsWith(':');
    }
  }
  return names;
}

/** Iniciais de palavras seguidas: "Unidade de Terapia Intensiva" → "uti". */
function initials(text: string): Set<string> {
  const words = bigWords(text);
  const found = new Set<string>();
  words.forEach((_, start) => {
    let letters = '';
    for (const word of words.slice(start, start + 6)) {
      letters += word[0];
      if (letters.length > 1) found.add(letters);
    }
  });
  return found;
}

const bigWords = (text: string) =>
  plain(text)
    .split(/[^a-z0-9]+/)
    .filter((word) => word && !SMALL_WORDS.has(word));

/** `name` faz parte, em `text`, de uma sigla da fonte escrita por extenso. */
function spellsAcronymOf(source: string, text: string, name: string): boolean {
  const words = bigWords(text);
  return [...findNames(source)]
    .filter((acronym) => /^[a-z]{2,6}$/.test(acronym))
    .some((acronym) =>
      words.some((_, start) => {
        const part = words.slice(start, start + acronym.length);
        return (
          part.map((word) => word[0]).join('') === acronym &&
          part.includes(name)
        );
      }),
    );
}

/** Nomes de `text` que `source` não traz, nem com outra grafia. */
export function namesNotIn(source: string, text: string): string[] {
  const spelled = spellOut(source);
  const known = new Set(
    [...findNames(source), ...plainWords(spelled).map(canonical)].map(singular),
  );
  const acronyms = initials(source);
  const simpleSource = plain(source);

  return [...findNames(text)].filter(
    (name) =>
      !known.has(singular(name)) &&
      !acronyms.has(name) &&
      !acronyms.has(singular(name)) &&
      !(name.includes(' ') && simpleSource.includes(name)) &&
      !spellsAcronymOf(source, text, name),
  );
}

/**
 * Nomes da vaga usados em `text` sem estar em `source`, mesmo em minúsculas:
 * a pessoa não disse que conhece.
 */
export function jobNamesNotIn(
  source: string,
  text: string,
  job: string | null | undefined,
): string[] {
  if (!job) return [];
  const used = new Set(plainWords(text).map(canonical).map(singular));
  const known = new Set(plainWords(source).map(canonical).map(singular));
  return [...findNames(job)].filter((name) => {
    const word = singular(name);
    return used.has(word) && !known.has(word) && !initials(source).has(word);
  });
}
