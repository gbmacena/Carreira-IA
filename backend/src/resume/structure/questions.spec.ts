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
