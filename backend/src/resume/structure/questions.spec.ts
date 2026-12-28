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
    [
      'Montei planilhas',
      'Com qual ferramenta você montou as planilhas?',
      'TOOL',
    ],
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
      'Criei telas em react',
      'Que ferramenta usou nas telas?',
      'TOOL',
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
