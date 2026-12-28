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
  ])('na dúvida, não trata "%s" como nome', (line) => {
    const text = build([line]);
    expect(text.contact.name).toBeNull();
    expect(text.hidden).toEqual([line]);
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
