import {
  BOAS,
  FraseDaTrava,
  OUTRAS_BOAS,
  OUTRAS_RUINS,
  OUTRAS_VAGAS,
  REAIS_BOAS,
  REAIS_RUINS,
  RUINS,
  VAGAS,
} from '../../../test/frases-da-trava';
import { affirmed, findInvention } from './guard';
import { findJobTools } from './names';
import { findNumbers } from './numbers';

const problems = (list: FraseDaTrava[]) =>
  list.map(({ text, ...source }) => ({
    original: source.original,
    text,
    answer: source.answer,
    rule: findInvention(text, source),
  }));

describe('conjunto de frases da trava', () => {
  it('nenhuma frase boa é recusada', () => {
    const refused = problems([...BOAS, ...OUTRAS_BOAS]).filter(
      ({ rule }) => rule,
    );
    expect(refused).toEqual([]);
  });

  it('nenhuma frase ruim passa', () => {
    const passed = problems([...RUINS, ...OUTRAS_RUINS]).filter(
      ({ rule }) => !rule,
    );
    expect(passed).toEqual([]);
  });
});

describe('frases que o Gemini escreveu', () => {
  it('nenhuma boa é recusada', () => {
    expect(problems(REAIS_BOAS).filter(({ rule }) => rule)).toEqual([]);
  });

  it('das ruins, só passam as duas que perdem um dado em palavras comuns', () => {
    const passed = problems(REAIS_RUINS).filter(({ rule }) => !rule);
    expect(passed.map(({ text }) => text)).toEqual([
      'Defini o padrão de eventos em Kafka com 6 equipes.',
      'Liderei 8 pessoas na construção do prontuário eletrônico em 11 hospitais.',
    ]);
  });
});

describe('tecnologias da vaga', () => {
  it.each<[string, string, string]>([
    ['tudo em maiúsculas', VAGAS.tiMaiusculas, 'docker kafka react typescript'],
    ['Título Com Iniciais', VAGAS.vendasTitulo, 'excel salesforce'],
    [
      'lista de TI',
      VAGAS.tiLista,
      'devops docker flink grafana kubernetes linux terraform zabbix',
    ],
    ['enfermagem', VAGAS.enfermagem, '12x36 acls coren tasy uti'],
    ['administrativo', VAGAS.administrativo, 'pacote office,sap'],
    ['professora', VAGAS.professora, 'google classroom'],
    ['logística', OUTRAS_VAGAS.log, ''],
    ['cozinha', OUTRAS_VAGAS.coz, ''],
    ['dados', OUTRAS_VAGAS.dados, 'airflow databricks spark'],
  ])('%s: só tecnologia, sem palavra comum', (_, job, expected) => {
    const separator = /google|office/.test(expected) ? ',' : ' ';
    expect([...findJobTools(job)].sort()).toEqual(
      expected ? expected.split(separator) : [],
    );
  });
});

describe('resposta da pessoa', () => {
  it.each([
    ['uns 4.200 clientes', 'uns 4.200 clientes.'],
    ['Usei ASP.NET e Node.js. Não usei Java', 'Usei ASP.NET e Node.js.'],
    ['caiu de 4,2 para 1.5 segundos', 'caiu de 4,2 para 1.5 segundos.'],
    ['R$ 1.500 por dia', 'R$ 1.500 por dia.'],
    ['Docker? Nem pensar', ''],
    ['Não usei Docker, só Redis', 'só Redis.'],
    ['nada de Postman', ''],
    ['conheço Postman só de nome', ''],
  ])('%s → %s', (answer, expected) => {
    expect(affirmed(answer)).toBe(expected);
  });
});

describe('números', () => {
  it.each<[string, number, string]>([
    ['4.200 clientes', 4200, ''],
    ['R$ 1.500', 1500, 'R$'],
    ['80.000 linhas', 80000, ''],
    ['1.5 segundo', 1.5, 's'],
    ['4,2 segundos', 4.2, 's'],
    ['mil clientes', 1000, ''],
    ['seiscentos pedidos', 600, ''],
    ['setecentas notas', 700, ''],
    ['novecentas caixas', 900, ''],
    ['duas mil e quinhentas peças', 2500, ''],
    ['trezentos e quarenta e cinco alunos', 345, ''],
    ['dezesseis turmas', 16, ''],
    ['uma dúzia de lojas', 12, ''],
    ['meia dúzia de lojas', 6, ''],
    ['uma dezena de lojas', 10, ''],
    ['três dezenas de lojas', 30, ''],
    ['uma centena de lojas', 100, ''],
    ['um milhar de lojas', 1000, ''],
    ['um terço das lojas', 33.3, '%'],
    ['1/3 das lojas', 33.3, '%'],
    ['um quarto das lojas', 25, '%'],
    ['metade das lojas', 50, '%'],
    ['dois anos e meio', 2.5, 'ano'],
    ['600ms', 600, 'ms'],
  ])('%s', (text, value, unit) => {
    expect(findNumbers(text)).toEqual([
      expect.objectContaining({ value, unit }),
    ]);
  });

  it('artigo, quarto de hotel e nome de produto não são números', () => {
    expect(
      findNumbers('Um sistema para um quarto de hotel, com S3 e 2FA'),
    ).toEqual([]);
  });

  it('03/2023 e março de 2023 são a mesma data', () => {
    expect(findNumbers('03/2023')).toEqual(findNumbers('março de 2023'));
  });
});
