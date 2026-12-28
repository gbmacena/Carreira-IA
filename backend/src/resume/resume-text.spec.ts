import { buildResumeText } from './resume-text';

const build = (lines: string[], links = []) =>
  buildResumeText({ pages: 1, lines, links });

describe('buildResumeText', () => {
  const lines = [
    'MARINA LOBATO',
    'Desenvolvedora Full Stack',
    'Florianópolis, SC | (48) 90000-0000 | marina@example.com | LinkedIn',
    'Rota Clara Sistemas\tmar. 2023 – atual',
    'Projeto em github.com/marina-exemplo/horta',
    'Marina Lobato, 2026',
  ];
  const links = [
    { url: 'https://www.linkedin.com/in/marina-exemplo', line: 2 },
    { url: 'mailto:marina@example.com', line: 2 },
    { url: 'https://github.com/marina-exemplo/horta/', line: 4 },
  ];

  it('esconde nome e contatos e mantém o índice das linhas', () => {
    const { original, hidden } = build(lines, links);

    expect(original).toEqual(lines);
    expect(hidden).toEqual([
      '[nome oculto]',
      'Desenvolvedora Full Stack',
      'Florianópolis, SC | [telefone oculto] | [e-mail oculto] | LinkedIn',
      'Rota Clara Sistemas\tmar. 2023 – atual',
      'Projeto em [link oculto]',
      '[nome oculto], 2026',
    ]);
  });

  it('guarda os contatos à parte, sem repetir link', () => {
    expect(build(lines, links).contact).toEqual({
      name: 'MARINA LOBATO',
      city: 'Florianópolis, SC',
      email: 'marina@example.com',
      phone: '(48) 90000-0000',
      links: [
        { url: 'https://www.linkedin.com/in/marina-exemplo', line: 2 },
        { url: 'https://github.com/marina-exemplo/horta/', line: 4 },
      ],
    });
  });

  it.each([
    ['Currículo', 'João da Silva'],
    ['João da Silva Desenvolvedor Pleno', ''],
    ['João da Silva\t(11) 98765-4321', ''],
    ['João da Silva | Vendas', ''],
  ])('acha o nome em "%s"', (first, second) => {
    const text = build([first, second]);
    expect(text.contact.name).toBe('João da Silva');
    expect(text.hidden.join('\n')).not.toContain('João');
  });

  it.each([
    'Desenvolvedora Full Stack',
    'Resumo Profissional',
    'Técnica de Enfermagem',
    'Rota Clara 2023',
    'Marina',
    'Trabalho com vendas desde sempre',
    'Dados Pessoais',
    'vendas e atendimento ao cliente',
    'Rua das Flores',
  ])('na dúvida, não trata "%s" como nome', (line) => {
    const text = build([line]);
    expect(text.contact.name).toBeNull();
    expect(text.hidden).toEqual([line]);
  });

  it.each([
    [
      'mais de cinco palavras',
      ['Maria Aparecida Conceição de Souza Lima dos Santos', 'Vendedora'],
      'Maria Aparecida Conceição de Souza Lima dos Santos',
    ],
    [
      'duas linhas ligadas por "da"',
      ['Rosângela Maria', 'da Silva Couto', 'Enfermeira'],
      'Rosângela Maria da Silva Couto',
    ],
    [
      'sobrenome na outra linha, confirmado pelo e-mail',
      ['WESLEY', 'ANTUNES', 'wesley.antunes@example.com'],
      'WESLEY ANTUNES',
    ],
    [
      'nome e cargo',
      ['Bruna Tavares - Auxiliar administrativa'],
      'Bruna Tavares',
    ],
    ['nome e área', ['Bruna Tavares – Vendas'], 'Bruna Tavares'],
    ['rótulo', ['Nome: Bruna Tavares', 'Idade: 22'], 'Bruna Tavares'],
    [
      'rótulo em minúsculas',
      ['CURRICULUM VITAE', 'nome completo: bruna tavares'],
      'bruna tavares',
    ],
    [
      'em minúsculas, confirmado pelo e-mail',
      ['bruna tavares', 'brunatavares22@example.com'],
      'bruna tavares',
    ],
  ])('esconde o nome: %s', (_, lines, name) => {
    const { contact, hidden } = build(lines);
    expect(contact.name).toBe(name);
    const seen = hidden.join('\n').toLowerCase();
    for (const word of name.toLowerCase().split(' ')) {
      if (word.length > 3) expect(seen).not.toContain(word);
    }
    expect(hidden).toHaveLength(lines.length);
  });

  it('não junta ao nome a linha que não é dele', () => {
    const lines = ['Marina Lobato', 'Disponível para viagens'];
    expect(build(lines).contact.name).toBe('Marina Lobato');
    expect(build(['Marina Lobato', 'Vendas Internas']).contact.name).toBe(
      'Marina Lobato',
    );
  });

  it('registro profissional não é cidade', () => {
    const { contact } = build([
      'Rosângela Couto',
      'Enfermeira | COREN-RJ 000.000',
      'Niterói - RJ',
    ]);
    expect(contact.city).toBe('Niterói, RJ');
  });

  it('usa e-mail e telefone do link quando o texto só tem a palavra', () => {
    const { contact } = build(
      ['Contato'],
      [
        { url: 'mailto:ana@example.com?subject=oi', line: 0 },
        { url: 'tel:+5548900000000', line: 0 },
      ],
    );
    expect(contact).toMatchObject({
      email: 'ana@example.com',
      phone: '+5548900000000',
      links: [],
    });
  });
});
