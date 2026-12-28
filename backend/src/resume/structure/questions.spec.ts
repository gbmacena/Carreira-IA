import { VAGAS } from '../../../test/frases-da-trava';
import { questionProblem } from './questions';

const check = (
  phrase: string,
  text: string,
  kind = 'QUANTITY',
  { head = '', job = '' } = {},
) => questionProblem({ kind: kind as any, text }, phrase, head, job);

describe('conferência das perguntas', () => {
  it.each([
    ['Fiz a tela de pedidos em React', 'Quantas lojas usam a tela de pedidos?'],
    [
      'Cuidei de pacientes na UTI',
      'Quantos pacientes você acompanhava por plantão na UTI?',
    ],
    ['Migrei o sistema em 2023', 'Quantas pessoas usam o sistema?'],
    ['Atendi clientes na loja', 'Para quantos clientes por dia?'],
    ['Usei Vue 3 no painel', 'Quantas pessoas usam o painel?'],
  ])('passa: %s → %s', (phrase, text) => {
    expect(check(phrase, text)).toBeNull();
  });

  it.each([
    ['Ajudei no estoque', 'Qual era o seu papel no estoque?', 'ROLE'],
    ['Fiz o relatório de vendas', 'O que mudou com o relatório?', 'RESULT'],
    ['Cuido do estoque', 'Há quanto tempo você cuida do estoque?', 'DEADLINE'],
    ['Migrei o banco', 'Em quanto tempo você migrou o banco?', 'DEADLINE'],
  ])('passa: %s → %s', (phrase, text, kind) => {
    expect(check(phrase, text, kind)).toBeNull();
  });

  it.each([
    [
      'já está escrito',
      'Reduzi a carga em 40%',
      'Quanto a carga caiu?',
      'QUANTITY',
    ],
    [
      'já está escrito',
      'Reduzi a carga',
      'Qual foi a redução da carga?',
      'RESULT',
    ],
    [
      'já está escrito',
      'Cuidei do estoque por 2 anos',
      'Quanto tempo no estoque?',
      'DEADLINE',
    ],
    [
      'já está escrito',
      'Coordenei o estoque',
      'Qual era o seu papel no estoque?',
      'ROLE',
    ],
    // O tipo declarado não disfarça o que a pergunta pede.
    [
      'já está escrito',
      'Atendi 40 clientes',
      'Quantos clientes você atendeu?',
      'RESULT',
    ],
    [
      'sugere a resposta',
      'Criei APIs em Node',
      'Você usou Docker nessas APIs?',
      'TOOL',
    ],
    ['sugere a resposta', 'Criei APIs', 'Houve ganho com as APIs?', 'RESULT'],
    ['genérica', 'Atendi clientes', 'Como foi a sua carreira?', 'RESULT'],
    [
      'genérica',
      'Trabalhei para uma loja',
      'Quais foram os ganhos para você?',
      'RESULT',
    ],
    [
      'traz dado novo',
      'Criei as APIs',
      'Quantas APIs você criou com Docker?',
      'QUANTITY',
    ],
    [
      'traz dado novo',
      'Criei as telas',
      'Qual das 12 telas é a principal?',
      'RESULT',
    ],
    ['forma', 'Atendi clientes', 'Quantos clientes você atendeu', 'QUANTITY'],
    [
      'forma',
      'Atendi clientes',
      `Quantos clientes ${'x'.repeat(150)}?`,
      'QUANTITY',
    ],
    ['tipo', 'Atendi clientes', 'Quantos clientes?', 'OUTRO'],
  ])('descarta (%s): %s → %s', (problem, phrase, text, kind) => {
    expect(check(phrase, text, kind)).toBe(problem);
  });

  // Perguntas que o Gemini fez de verdade, sobre currículos inventados.
  it.each([
    [
      'Fazia triagem, curativos e administração de medicação.',
      'Qual era a média diária de triagens realizadas no pronto atendimento?',
      'QUANTITY',
    ],
    [
      'Cuido de pacientes graves na UTI em plantões de 12 horas.',
      'Quantos leitos ou pacientes graves eram acompanhados simultaneamente na UTI?',
      'QUANTITY',
    ],
    [
      'Ajudei dois colegas a montar um aplicativo de horários de ônibus em Flutter.',
      'Qual foi o seu papel exato no desenvolvimento do aplicativo de horários?',
      'ROLE',
    ],
    [
      'Ajuste do site para celular.',
      'Qual foi o impacto do ajuste do site para celular?',
      'RESULT',
    ],
  ])('real, passa: %s → %s', (phrase, text, kind) => {
    expect(check(phrase, text, kind)).toBeNull();
  });

  // Um número na frase só responde a pergunta se contar a mesma coisa.
  it.each([
    [
      'No emprego atual, cuido do módulo de entregas, usado por 38 transportadoras, e reviso o código de 2 pessoas da equipe.',
      'Quantas entregas diárias o módulo de entregas costuma processar?',
    ],
    [
      'Levei a importação de planilhas para uma fila com BullMQ e Redis. Arquivos de até 50 mil linhas deixaram de travar a tela do operador.',
      'Quantos arquivos de planilhas são importados por dia na fila com BullMQ?',
    ],
    [
      'Desenvolvi em Spring Boot a API de estorno, que atende 1.200 lojas.',
      'Quantas requisições por segundo a API de estorno costuma receber?',
    ],
    [
      'Desenvolvi o serviço de estoque das 140 lojas em Java e PostgreSQL.',
      'Qual era o volume de acessos diários no serviço de estoque das lojas?',
    ],
    [
      'Coordeno a troca do sistema de crédito, que saiu de um único programa em COBOL para 9 serviços em Java.',
      'Quantas transações por segundo o sistema de crédito processa?',
    ],
    [
      'Liderei 8 pessoas na construção do prontuário eletrônico, hoje em 11 hospitais.',
      'Quantos pacientes são atendidos diariamente no prontuário eletrônico?',
    ],
  ])('real, passa com outro número na frase: %s → %s', (phrase, text) => {
    expect(check(phrase, text)).toBeNull();
  });

  it.each([
    ['Atendo 1.200 lojas com a API', 'Quantas lojas a API atende?'],
    ['Atendo 1.200 lojas com a API', 'Qual é o número de lojas da API?'],
    ['Liderei 8 pessoas no projeto', 'Quantos profissionais no projeto?'],
    [
      'Liderei 8 pessoas no projeto',
      'Qual era o tamanho da equipe do projeto?',
    ],
    ['Atendi 40 clientes na loja', 'Quantas pessoas você atendia na loja?'],
    ['Atendi 40 pessoas na loja', 'Quantos clientes você atendia na loja?'],
    ['Cuidei de 5 pacientes na UTI', 'Quantos leitos ou pacientes na UTI?'],
    ['Reduzi a carga em 40%', 'Qual foi o percentual da carga?'],
    ['Liderei uma equipe de 5', 'Quantas pessoas na equipe?'],
    [
      'Vendas de R$ 80 mil por mês, em média.',
      'Quais foram os produtos mais vendidos para alcançar a média de R$ 80 mil?',
    ],
  ])('já está escrito, com as mesmas coisas: %s → %s', (phrase, text) => {
    expect(check(phrase, text)).toBe('já está escrito');
  });

  it('supor melhora continua barrado', () => {
    expect(
      check(
        'Migrei 14 rotinas de PL/SQL para serviços em Java, com testes em JUnit.',
        'O que melhorou na performance após migrar as rotinas de PL/SQL?',
        'RESULT',
      ),
    ).toBe('supõe resultado');
  });

  it.each([
    [
      'detalhe',
      'Migrei 14 rotinas de PL/SQL para serviços em Java, com testes em JUnit.',
      'Quantas linhas de código em média continha cada uma das rotinas de PL/SQL migradas?',
      'QUANTITY',
    ],
    [
      'detalhe',
      'Ajudo na loja da família com o estoque e as contas.',
      'Quais ferramentas ou cadernos você utilizava para controlar as contas?',
      'TOOL',
    ],
    [
      'detalhe',
      'Criação de scripts em Bash para backup dos servidores Linux.',
      'Quais distribuições Linux foram utilizadas para a criação dos scripts de backup?',
      'RESULT',
    ],
    [
      'não pede quantidade',
      'Atendimento de chamados no GLPI.',
      'Quais tipos de chamados mais recorrentes eram resolvidos no GLPI?',
      'QUANTITY',
    ],
    [
      'supõe resultado',
      'Montei o painel de estoque que as 14 lojas consultam todos os dias.',
      'Qual foi a redução no tempo de consulta após a criação do painel de estoque?',
      'RESULT',
    ],
  ])('real, descarta (%s): %s → %s', (problem, phrase, text, kind) => {
    expect(check(phrase, text, kind)).toBe(problem);
  });

  it.each([
    [
      VAGAS.tiMaiusculas,
      'Criei telas do sistema',
      'Quantas pessoas do time usam as telas do sistema?',
    ],
    [
      VAGAS.vendasTitulo,
      'Trabalhei com vendas na loja',
      'Quantos clientes você atendia por dia na loja?',
    ],
    [
      VAGAS.tiLista,
      'Fiz scripts de backup',
      'Quantos servidores entravam nos scripts de backup?',
    ],
    [
      VAGAS.enfermagem,
      'Cuidei da medicação da ala',
      'Para quantos pacientes você preparava a medicação?',
    ],
    [
      VAGAS.administrativo,
      'Emitia notas da empresa',
      'Quantas notas fiscais você emitia por mês?',
    ],
    [
      VAGAS.professora,
      'Dei aulas de reforço',
      'Quantos alunos iam às aulas de reforço?',
    ],
  ])('palavra comum da vaga não derruba a pergunta', (job, phrase, text) => {
    expect(check(phrase, text, 'QUANTITY', { job })).toBeNull();
  });

  it('não sugere o que veio só da vaga, nem em minúsculas', () => {
    const job = 'Vaga com experiência em Flink e Kafka';
    const text = 'Quantos eventos com flink passam pela fila?';
    expect(check('Criei a fila de eventos', text, 'QUANTITY', { job })).toBe(
      'traz dado novo',
    );
    expect(
      check('Criei a fila de eventos em Flink', text, 'QUANTITY', { job }),
    ).toBeNull();
  });
});
