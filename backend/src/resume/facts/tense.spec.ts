import { periodTense } from '../pdf/experience-time';
import { changesTense, tenseOf } from './tense';

describe('tempo do verbo', () => {
  it.each([
    ['Reduzi o prazo', 'past'],
    ['Fazia triagem e curativos', 'past'],
    ['No emprego atual, cuido do módulo e reviso o código', 'present'],
    ['Trabalho com Java', 'present'],
    ['Treino a equipe', 'present'],
    ['Migrei o sistema e cuido dele', null],
    // Substantivo não é verbo.
    ['Cadastro de clientes', null],
    ['Desenvolvimento de telas', null],
    ['Trabalho de conclusão em Python', null],
    ['Engenharia de dados', null],
    ['Gerência do estoque', null],
    ['Projeto Achados, com API e UTI', null],
    ['O cadastro usa Python', null],
  ])('%s: %s', (text, expected) => {
    expect(tenseOf(text)).toBe(expected);
  });

  it.each<[string, string, string, 'present' | 'past' | null, string, boolean]>(
    [
      [
        'passado vira presente',
        'Reduzi o prazo',
        'Reduzo o prazo',
        'present',
        '',
        true,
      ],
      [
        'presente vira passado',
        'Cuido do caixa',
        'Cuidei do caixa',
        'present',
        '',
        true,
      ],
      [
        'com outro verbo',
        'Troquei as planilhas',
        'Automatizo as cargas',
        'present',
        '',
        true,
      ],
      [
        'só a segunda metade',
        'Criei e testei a API',
        'Criei e testo a API',
        null,
        '',
        true,
      ],
      [
        'mesmo tempo',
        'Arrumava o estoque',
        'Organizei o estoque',
        'past',
        '',
        false,
      ],
      [
        'a resposta conta outro tempo',
        'Criei o painel',
        'Criei e mantenho o painel',
        'past',
        'hoje mantenho ele',
        false,
      ],
      [
        'substantivo em emprego atual',
        'Ajuste do site',
        'Ajusto o site',
        'present',
        '',
        false,
      ],
      [
        'substantivo em emprego atual, no passado',
        'Ajuste do site',
        'Ajustei o site',
        'present',
        '',
        false,
      ],
      [
        'substantivo em emprego encerrado',
        'Ajuste do site',
        'Ajustei o site',
        'past',
        '',
        false,
      ],
      [
        'substantivo em emprego encerrado, no presente',
        'Ajuste do site',
        'Ajusto o site',
        'past',
        '',
        true,
      ],
      [
        'resposta no passado em emprego atual',
        'Ajuste do site',
        'Ajustei o site',
        'present',
        'ajustei em 2024',
        false,
      ],
      ['sem período', 'Ajuste do site', 'Ajusto o site', null, '', false],
    ],
  )('%s', (_, original, text, period, answer, expected) => {
    expect(changesTense(original, answer, text, period)).toBe(expected);
  });

  it.each([
    ['mar. 2024 – atual', 'present'],
    ['2022 até hoje', 'present'],
    ['Desde 2023', 'present'],
    ['02/2018 a 04/2021', 'past'],
    ['2019', 'past'],
    ['2026', null],
    ['meio período', null],
    [null, null],
  ])('período %s: %s', (period, expected) => {
    expect(periodTense(period, new Date('2026-12-28'))).toBe(expected);
  });

  it.each<[string, string, 'present' | 'past']>([
    [
      'Suporte técnico a usuários',
      'Presto suporte técnico a usuários',
      'present',
    ],
    ['Responsável pelo estoque', 'Cuido do estoque', 'present'],
    ['Atendimento ao público', 'Atendi o público', 'past'],
    ['Participação em reuniões', 'Participo de reuniões semanais', 'present'],
    [
      'Criei scripts de backup',
      'Escrevi scripts de backup, que rodam toda noite',
      'present',
    ],
    [
      'Atendia clientes e hoje treino a equipe',
      'Atendi clientes e treino a equipe',
      'present',
    ],
    ['Sou responsável pelo caixa', 'Cuido do caixa', 'present'],
    ['Uso Excel', 'Utilizo Excel nas planilhas', 'present'],
    ['Auxilio no caixa', 'Ajudo no caixa', 'present'],
    ['Vendas de móveis', 'Vendi móveis', 'past'],
    ['Estágio em redes', 'Estagiei em redes', 'past'],
    [
      'Monitoramento de servidores',
      'Monitoro servidores com Zabbix',
      'present',
    ],
    ['Aulas de reforço', 'Dou aulas de reforço', 'present'],
    ['Aulas de reforço', 'Dava aulas de reforço', 'past'],
    [
      'Recebimento de mercadoria e conferência',
      'Recebo mercadoria e confiro as notas',
      'present',
    ],
    ['Organização do estoque', 'Mantive o estoque organizado', 'past'],
    [
      'Construí a API',
      'Construí a API, com testes e registro de erros',
      'past',
    ],
    [
      'Fiz estágio e curso técnico',
      'Fiz estágio e curso técnico em redes',
      'past',
    ],
    ['Escrevi o guia', 'Escrevi o guia, texto que a equipe usa', 'past'],
    ['Corrigi defeitos', 'Corrigi defeitos e apoiei o time', 'past'],
    ['Faço entregas', 'Entrego pedidos', 'present'],
    ['Conferência de notas', 'Conferi notas fiscais', 'past'],
    ['Limpeza das salas', 'Limpo as salas', 'present'],
    ['Desenvolvimento de telas', 'Desenvolvi 12 telas', 'present'],
    ['Venda de planos', 'Vendo planos por telefone', 'present'],
    [
      'Digo aos alunos o que estudar',
      'Oriento os alunos nos estudos',
      'present',
    ],
    ['Saí para vender na rua', 'Vendi na rua', 'past'],
    ['Dirigia o caminhão da empresa', 'Dirigi o caminhão da empresa', 'past'],
    ['Reponho as prateleiras', 'Abasteço as prateleiras', 'present'],
    [
      'Emito notas e cobro clientes',
      'Emito notas e cobro clientes atrasados',
      'present',
    ],
  ])('aceita: %s → %s', (original, text, period) => {
    expect(changesTense(original, '', text, period)).toBe(false);
  });

  it.each<[string, string, 'present' | 'past']>([
    ['Montei a rede', 'Monto a rede', 'present'],
    ['Vendo planos', 'Vendi planos', 'present'],
    ['Corrigi provas', 'Corrijo provas', 'present'],
    ['Dirijo caminhão', 'Dirigi caminhão', 'present'],
    ['Construí a API', 'Construo a API', 'present'],
    ['Dei aulas', 'Dou aulas', 'past'],
    ['Fazia entregas', 'Faço entregas', 'past'],
    ['Limpeza das salas', 'Limpo as salas', 'past'],
    ['Trouxe clientes', 'Trago clientes novos', 'present'],
    ['Implantei o sistema', 'Implanto o sistema', 'present'],
    ['Atualizei os preços', 'Atualizo os preços', 'present'],
    ['Escrevi o guia', 'Escrevo o guia', 'past'],
    ['Fechei o caixa', 'Fecho o caixa', 'present'],
    [
      'Comecei o projeto e treinei a equipe',
      'Começo o projeto e treino a equipe',
      'present',
    ],
    ['Atendimento ao público', 'Atendo o público', 'past'],
    ['Ajudei no caixa', 'Ajudo no caixa', 'past'],
  ])('recusa: %s → %s', (original, text, period) => {
    expect(changesTense(original, '', text, period)).toBe(true);
  });
});
