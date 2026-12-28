import { isMeasure } from './numbers';
import { plain, plainWords, singular } from './plain-text';

/** Ferramentas que muita gente escreve em minúsculas. */
const TOOLS = new Set(
  // Linguagens e bibliotecas
  (
    'javascript typescript node.js react next.js nestjs vue.js nuxt angular svelte jquery express fastify remix astro gatsby ' +
    'redux zustand mobx rxjs axios vite webpack babel eslint prettier storybook tailwind bootstrap sass html css ' +
    'python java kotlin swift php ruby rust golang scala elixir erlang perl cobol delphi clojure haskell matlab vba lua dart solidity ' +
    'django flask fastapi laravel symfony codeigniter rails spring flutter ionic expo electron blazor xamarin quarkus micronaut ' +
    'prisma sequelize typeorm hibernate sqlalchemy mongoose drizzle celery pydantic ' +
    // Testes e qualidade
    'jest cypress selenium playwright vitest junit pytest phpunit mocha puppeteer cucumber appium postman insomnia swagger openapi sonarqube ' +
    // Bancos, filas e dados
    'postgresql mongodb mysql mariadb sqlite oracle sql nosql redis bullmq kafka rabbitmq activemq memcached elasticsearch opensearch kibana logstash ' +
    'dynamodb firebase firestore supabase cassandra neo4j snowflake bigquery redshift databricks airflow dbt spark hadoop hive ' +
    'pandas numpy tensorflow pytorch keras sklearn scikit-learn opencv jupyter tableau looker qlik metabase superset powerbi langchain ' +
    // Infraestrutura
    'docker podman kubernetes helm istio openshift terraform ansible puppet jenkins argocd circleci aws azure gcp heroku vercel netlify cloudflare ' +
    'linux ubuntu debian centos nginx apache tomcat vmware proxmox virtualbox prometheus grafana datadog splunk zabbix nagios sentry opentelemetry ' +
    'git github gitlab bitbucket svn graphql grpc websocket websockets webhook webhooks oauth keycloak microsservicos microservicos microservices serverless ' +
    // Editores
    'pycharm intellij vscode xcode eclipse netbeans ' +
    // Sem código e automação
    'bubble n8n zapier typebot webflow wix wordpress elementor shopify woocommerce magento vtex nuvemshop ' +
    // Desenho, foto e vídeo
    'figma photoshop illustrator indesign lightroom canva coreldraw autocad revit sketchup solidworks archicad blender capcut ' +
    // Escritório e gestão
    'excel powerpoint outlook onedrive sharepoint jira confluence trello notion asana clickup slack scrum kanban itil ' +
    'sap totvs protheus omie bling salesforce hubspot pipedrive zendesk freshdesk mailchimp siscomex siafi tasy mainframe'
  ).split(' '),
);
const TOOL_PHRASES = [
  'power bi',
  'power automate',
  'power apps',
  'power query',
  'google sheets',
  'google analytics',
  'google ads',
  'google classroom',
  'google cloud',
  'google data studio',
  'google tag manager',
  'facebook ads',
  'meta ads',
  'rd station',
  'pacote office',
  'microsoft teams',
  'react native',
  'react query',
  'spring boot',
  'ruby on rails',
  'machine learning',
  'github actions',
  'azure devops',
  'visual studio',
  'android studio',
  'sql server',
  'after effects',
  'active directory',
  'conta azul',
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

const MEASURES = /^(?:[KMGT]B|HD|RAM|R\$)$/;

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

/** Linha toda em maiúsculas, ou Com Iniciais Assim: maiúscula não diz nada. */
function isHeading(sentence: string): boolean {
  const big = (sentence.match(/\p{L}{4,}/gu) ?? []) as string[];
  const upper = big.filter((word) => /^\p{Lu}/u.test(word)).length;
  return big.length > 1 && upper / big.length > 0.6;
}

/**
 * O que afirma algo verificável: tecnologia, sigla, empresa, nome próprio.
 * Com `skipHeadings`, título em maiúsculas não vira uma lista de nomes.
 */
export function findNames(
  text: string,
  { skipHeadings = false } = {},
): Set<string> {
  const names = new Set<string>();
  const simple = plain(text);
  for (const phrase of TOOL_PHRASES) {
    if (simple.includes(phrase)) names.add(phrase);
  }

  for (const sentence of spellOut(text).split(/(?<=[.!?])\s+|\n/)) {
    const ignoreCase = skipHeadings && isHeading(sentence);
    let isFirst = true;
    let afterColon = false;
    for (const token of sentence.split(/[\s,;()|]+|\/(?=[A-Za-z])/)) {
      const word = token.replace(/^[^\p{L}\p{N}.]+|[^\p{L}\p{N}+#%]+$/gu, '');
      if (!/[\p{L}\p{N}]/u.test(word) || MEASURES.test(word)) continue;

      const name = canonical(word);
      const isProper =
        !ignoreCase &&
        /^\p{Lu}/u.test(word) &&
        !isFirst &&
        !(afterColon && PAST_VERB.test(name));
      const isTechnical =
        !(ignoreCase && /^\p{Lu}+$/u.test(word)) &&
        LOOKS_TECHNICAL.test(word) &&
        !/^[\d.,%]+$/.test(word) &&
        !isMeasure(word);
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
export function namesNotIn(
  source: string,
  text: string,
  options?: Parameters<typeof findNames>[1],
): string[] {
  const spelled = spellOut(source);
  const known = new Set(
    [...findNames(source), ...plainWords(spelled).map(canonical)].map(singular),
  );
  const acronyms = initials(source);
  const simpleSource = plain(source);

  return [...findNames(text, options)].filter(
    (name) =>
      !known.has(singular(name)) &&
      !acronyms.has(name) &&
      !acronyms.has(singular(name)) &&
      !(name.includes(' ') && simpleSource.includes(name)) &&
      !spellsAcronymOf(source, text, name),
  );
}

// Fins de palavra comum: "Comunicação", "Organização", "Atendimento".
const COMMON_ENDING =
  /(?:cao|coes|sao|soes|mento|dade|ncia|gem|ismo|ista|tica|tico|nte|vel|veis|ura|eira|eiro|ario|aria|orio|oria|ivo|iva|ado|ada|ido|ida|dor|dora|al|ais|ar|er|ir)s?$/;
// Comuns que não têm fim marcante e aparecem com maiúscula nos anúncios.
const COMMON_WORDS = new Set(
  (
    'venda estoque caixa loja cliente equipe time nota rede backup produto servico projeto processo sistema site app ' +
    'dados aula aluno prova turma escola obra cozinha limpeza compra pedido entrega rota frota cobranca financas custo ' +
    'contrato documento planilha arquivo agenda meta prazo rotina escala turno plantao curativo vacina exame saude higiene ' +
    'seguranca qualidade logistica transporte carga deposito informatica computador hardware software internet telefone ' +
    'email ingles espanhol portugues matematica historia ciencias pratica foco etica respeito empatia lideranca vontade'
  ).split(' '),
);
const isCommonWord = (name: string) =>
  COMMON_ENDING.test(name) || COMMON_WORDS.has(singular(name));
const LIST_BREAK = /[,;|•:/]|\.$| e | ou | and | or /;

/**
 * Tecnologias da vaga. O anúncio usa maiúscula em título e em palavra comum
 * ("SOBRE A VAGA", "Atendimento ao Cliente"), então maiúscula sozinha não
 * prova nada: vale ferramenta conhecida, grafia de produto, sigla curta e o
 * que está na mesma lista de uma ferramenta.
 */
export function findJobTools(job: string): Set<string> {
  const tools = new Set<string>();
  for (const line of spellOut(job).split(/\n|(?<=[.!?:])\s+/)) {
    const simple = plain(line);
    for (const phrase of TOOL_PHRASES) {
      if (simple.includes(phrase)) tools.add(phrase);
    }

    const words = line.match(/[\p{L}\p{N}][\p{L}\p{N}.+#-]*/gu) ?? [];
    const big = words.filter((word) => word.length > 3);
    const isShouting =
      big.filter((word) => word === word.toUpperCase()).length >
      big.length * 0.5;
    for (const word of words) {
      const name = canonical(word);
      const isProduct =
        /[a-z][A-Z]|[+#]$|\p{L}\d|\.[a-z]{2}/u.test(word) &&
        !isMeasure(word) &&
        !/^\p{Lu}?\p{Ll}+$/u.test(word);
      const isAcronym =
        !isShouting && /^[A-Z][A-Z0-9]{1,4}$/.test(word) && word.length <= 5;
      if (TOOLS.has(name) || isProduct || isAcronym) tools.add(name);
    }

    if (isShouting) continue;
    const items = line.split(LIST_BREAK).map((item) => item.trim());
    const isToolList = items.some((item) =>
      item.split(' ').some((word) => TOOLS.has(canonical(word))),
    );
    if (!isToolList) continue;
    for (const item of items) {
      // "Experiência em Flink e Kafka": o nome vem depois do "em".
      const [word] =
        item.match(/(?:^|(?<= (?:em|com) ))\p{Lu}[\p{L}\d]+$/u) ?? [];
      if (word && !isCommonWord(canonical(word))) tools.add(canonical(word));
      // "Jetpack Compose": produto com nome de duas palavras.
      const isPair = /^\p{Lu}[\p{L}\d]+ \p{Lu}[\p{L}\d]+$/u.test(item);
      if (isPair && !plainWords(item).some(isCommonWord))
        tools.add(plain(item));
    }
  }
  return tools;
}

/**
 * Tecnologias da vaga usadas em `text` sem estar em `source`, mesmo em
 * minúsculas: a pessoa não disse que conhece.
 */
export function jobToolsNotIn(
  source: string,
  text: string,
  job: string | null | undefined,
): string[] {
  if (!job) return [];
  const used = new Set(plainWords(text).map(canonical).map(singular));
  const known = new Set(plainWords(source).map(canonical).map(singular));
  return [...findJobTools(job)].filter((name) => {
    if (name.includes(' ')) {
      return plain(text).includes(name) && !plain(source).includes(name);
    }
    const word = singular(name);
    return used.has(word) && !known.has(word) && !initials(source).has(word);
  });
}

/**
 * Palavra que a IA diz faltar no currículo. Só conta o que não aparece nem com
 * outra terminação: "atendimento" já está em "atendi".
 */
export function usesMissingKeyword(
  source: string,
  text: string,
  keyword: string,
): boolean {
  const words = plainWords(keyword).filter((word) => !SMALL_WORDS.has(word));
  const phrase = ` ${plainWords(keyword).join(' ')} `;
  if (!words.length || !` ${plainWords(text).join(' ')} `.includes(phrase)) {
    return false;
  }
  const known = plainWords(source).map(canonical);
  const isKnown = (word: string) => {
    const name = canonical(word);
    if (TOOLS.has(name)) return known.includes(name);
    const root = word.slice(0, Math.max(4, word.length - 4));
    return known.some((other) => other.startsWith(root));
  };
  const isCommon = (word: string) =>
    !TOOLS.has(canonical(word)) && COMMON_ENDING.test(word);
  return !words.every((word) => isKnown(word) || isCommon(word));
}
