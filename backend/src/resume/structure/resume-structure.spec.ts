import { buildResumeText, sourceContact } from '../resume-text';
import { AiQuestion, AiStructure, buildResume } from './resume-structure';

const LINES = [
  'Marina Lobato', // 1
  'Desenvolvedora Full Stack', // 2
  'Florianópolis, SC | (48) 90000-0000 | marina@example.com | LinkedIn', // 3
  'Disponível para viagens', // 4
  'RESUMO', // 5
  'Desenvolvedora com foco em sistemas de', // 6
  'logística e gestão.', // 7
  'EXPERIÊNCIA', // 8
  'Rota Clara Sistemas\tmar. 2023 – atual', // 9
  'Desenvolvedora Full Stack | Remoto', // 10
  '• Fiz a tela de pedidos em React e ajudei', // 11
  'a equipe de entregas.', // 12
  '• Escrevi testes para o módulo de cobrança.', // 13
  'Contábil Aroeira\t2021 – 2022', // 14
  '• Mantive o site github.com/aroeira/site no ar.', // 15
  'HABILIDADES', // 16
  'Linguagens: TypeScript, Python, SQL (PostgreSQL, MySQL), Go.', // 17
  'FORMAÇÃO', // 18
  'Sistemas de Informação | Faculdade Serra | 2020', // 19
];
const text = buildResumeText({
  pages: 1,
  lines: LINES,
  links: [{ url: 'https://www.linkedin.com/in/exemplo/', line: 2 }],
});
const source = { lines: text.hidden, contact: sourceContact(text) };

const answer: AiStructure = {
  nameLine: 1,
  titleLine: 2,
  sections: [
    { type: 'PROFILE', titleLine: 5, entries: [{ head: [], items: [[6, 7]] }] },
    {
      type: 'EXPERIENCE',
      titleLine: 8,
      entries: [
        {
          head: [9, 10],
          org: 'Rota Clara Sistemas',
          role: 'Desenvolvedora Full Stack',
          period: 'mar. 2023 – atual',
          items: [
            [11, 12],
            [13, 13],
          ],
        },
        {
          head: [14],
          org: 'Contábil Aroeira',
          role: 'Diretora de Tecnologia',
          period: '2021 – 2022',
          items: [[15, 15]],
        },
      ],
    },
    { type: 'SKILLS', titleLine: 16, entries: [{ items: [[17, 17]] }] },
    {
      type: 'EDUCATION',
      titleLine: 18,
      entries: [
        {
          head: [19],
          org: 'Faculdade Serra',
          role: 'Sistemas de Informação',
          period: '2020',
        },
      ],
    },
  ],
  weakLines: [11],
};
const change = (edit: (copy: any) => void): AiStructure => {
  const copy = structuredClone(answer);
  edit(copy);
  return copy;
};
const build = (
  structure: AiStructure = answer,
  questions: AiQuestion[] = [],
  jobDescription?: string,
) => buildResume(structure, questions, { ...source, jobDescription });
const allText = (resume: ReturnType<typeof build>) =>
  resume.sections
    .flatMap(({ title, entries }) => [
      title,
      ...entries.flatMap(({ org, role, period, detail, items }) => [
        org,
        role,
        period,
        detail,
        ...items.map((item) => item.text),
      ]),
    ])
    .filter(Boolean)
    .join('\n');

describe('buildResume', () => {
  it('monta seções, cabeçalhos e frases com o texto original', () => {
    const resume = build();

    expect(resume.contact).toEqual({
      name: 'Marina Lobato',
      title: 'Desenvolvedora Full Stack',
      city: 'Florianópolis, SC',
      phone: '(48) 90000-0000',
      email: 'marina@example.com',
      links: [
        { label: 'LinkedIn', url: 'https://www.linkedin.com/in/exemplo/' },
      ],
    });
    const [profile, experience, skills, education, other] = resume.sections;
    expect(profile.entries[0].items[0].text).toBe(
      'Desenvolvedora com foco em sistemas de logística e gestão.',
    );
    expect(experience.entries[0]).toMatchObject({
      org: 'Rota Clara Sistemas',
      role: 'Desenvolvedora Full Stack',
      period: 'mar. 2023 – atual',
      detail: 'Remoto',
      items: [
        {
          text: 'Fiz a tela de pedidos em React e ajudei a equipe de entregas.',
        },
        { text: 'Escrevi testes para o módulo de cobrança.' },
      ],
    });
    expect(skills.entries[0].items[0].text).toBe(LINES[16]);
    expect(education.entries[0]).toMatchObject({
      org: 'Faculdade Serra',
      role: 'Sistemas de Informação',
      detail: null,
    });
    expect(other.entries[0].items[0].text).toBe('Disponível para viagens');
  });

  it('cargo que não está no cabeçalho não entra', () => {
    const [, experience] = build().sections;
    expect(experience.entries[1]).toMatchObject({
      org: 'Contábil Aroeira',
      role: null,
    });
    expect(allText(build())).not.toContain('Diretora');
  });

  it('sem empresa nem cargo reconhecidos, usa a linha inteira', () => {
    const { sections } = build(
      change(({ sections: [, experience] }) => {
        experience.entries[0].org = 'Outra Empresa';
        experience.entries[0].role = 'Outro cargo';
      }),
    );
    expect(sections[1].entries[0]).toMatchObject({
      org: 'Rota Clara Sistemas | Desenvolvedora Full Stack | Remoto',
      role: null,
      period: 'mar. 2023 – atual',
    });
  });

  it('período partido em duas linhas do cabeçalho continua inteiro', () => {
    const lines = ['Estatística, Universidade Azul, 2016 a', '2020'];
    const { sections } = buildResume(
      {
        sections: [
          {
            type: 'EDUCATION',
            entries: [
              {
                head: [1, 2],
                org: 'Universidade Azul',
                role: 'Estatística',
                period: '2016 a 2020',
              },
            ],
          },
        ],
      },
      [],
      {
        lines,
        contact: sourceContact(buildResumeText({ pages: 1, lines, links: [] })),
      },
    );
    expect(sections[0].entries[0]).toMatchObject({
      org: 'Universidade Azul',
      period: '2016 a 2020',
      detail: null,
    });
  });

  it('linha que a IA esqueceu entra junto da anterior', () => {
    const { sections } = build(
      change(({ sections: [, experience] }) => {
        experience.entries[0].items = [[11, 11]];
      }),
    );
    expect(sections[1].entries[0].items.map((item) => item.text)).toEqual([
      'Fiz a tela de pedidos em React e ajudei a equipe de entregas.',
      'Escrevi testes para o módulo de cobrança.',
    ]);
  });

  it('linha repetida fica no primeiro lugar, e a que não existe é ignorada', () => {
    const { sections } = build(
      change(({ sections: [profile, experience] }) => {
        experience.entries[0].items.push([6, 7], [500, 501], [-3, 0], ['x']);
        profile.entries[0].head = [9999];
      }),
    );
    expect(sections[1].entries[0].items).toHaveLength(2);
    expect(sections[0].entries[0].items).toHaveLength(1);
  });

  // Na segunda, o Gemini inventou o cargo "Auxiliar" de verdade.
  it.each([
    ['sem cargo', undefined],
    ['com cargo que não está na linha', 'Auxiliar'],
  ])('frase também no cabeçalho pode mudar: %s', (_, role) => {
    const phrase = 'Ajudo na loja da família com o estoque e as contas.';
    const lines = ['Bruna Tavares', 'Outras experiências', phrase];
    const draft = buildResume(
      {
        nameLine: 1,
        sections: [
          {
            type: 'EXPERIENCE',
            titleLine: 2,
            entries: [
              { head: [3], org: 'loja da família', role, items: [[3, 3]] },
            ],
          },
        ],
        weakLines: [3],
      },
      [],
      {
        lines,
        contact: sourceContact(buildResumeText({ pages: 1, lines, links: [] })),
      },
    );
    expect(draft.items.map((item) => item.originalText)).toEqual([phrase]);
    expect(draft.sections[0].entries[0].org).toBeNull();
  });

  it('cabeçalho repetido nos itens não vira frase, mesmo com vírgula', () => {
    const head = 'Loja Aurora, Auxiliar de estoque, 2023';
    const phrase = 'Organizei o estoque da loja.';
    const lines = ['Bruna Tavares', 'Experiência', head, phrase];
    const draft = buildResume(
      {
        nameLine: 1,
        sections: [
          {
            type: 'EXPERIENCE',
            titleLine: 2,
            entries: [
              {
                head: [3],
                org: 'Loja Aurora',
                role: 'Auxiliar de estoque',
                period: '2023',
                items: [
                  [3, 3],
                  [4, 4],
                ],
              },
            ],
          },
        ],
        weakLines: [3, 4],
      },
      [],
      {
        lines,
        contact: sourceContact(buildResumeText({ pages: 1, lines, links: [] })),
      },
    );
    expect(draft.items.map((item) => item.originalText)).toEqual([phrase]);
    expect(draft.sections[0].entries[0]).toMatchObject({
      org: 'Loja Aurora',
      role: 'Auxiliar de estoque',
      period: '2023',
    });
  });

  it('palavra com hífen partida na quebra de linha volta inteira', () => {
    const lines = [
      'Ana Lima',
      'Resumo',
      'Enfermeira de UTI, com COREN-',
      'RJ ativo.',
    ];
    const draft = buildResume(
      {
        nameLine: 1,
        sections: [
          { type: 'PROFILE', titleLine: 2, entries: [{ items: [[3, 4]] }] },
        ],
      },
      [],
      {
        lines,
        contact: sourceContact(buildResumeText({ pages: 1, lines, links: [] })),
      },
    );
    expect(draft.items[0].originalText).toBe(
      'Enfermeira de UTI, com COREN-RJ ativo.',
    );
  });

  it('um trecho não engole o emprego seguinte', () => {
    const { sections } = build(
      change(({ sections: [, experience] }) => {
        experience.entries[0].items = [[11, 19]];
      }),
    );
    expect(sections[1].entries).toHaveLength(2);
    expect(sections[1].entries[0].items).toHaveLength(2);
  });

  it('nenhuma linha some, qualquer que seja o estrago pequeno na resposta', () => {
    const words = (value: string) =>
      value
        .replace(/[•|\t\n]/g, ' ')
        .split(/\s+/)
        .filter((word) => /[\p{L}\d]/u.test(word));
    const expected = words(LINES.slice(3).join(' ')).sort();
    const damages: ((copy: any) => void)[] = [
      () => {},
      ({ sections }) => (sections[1].entries[0].items = [[13, 13]]),
      ({ sections }) => delete sections[1].entries[0].items,
      ({ sections }) => (sections[1].titleLine = 99),
      ({ sections }) => (sections[1].type = 'INVENTADO'),
      ({ sections }) => (sections[1].entries[0].head = [9]),
      ({ sections }) => (sections[2].titleLine = null),
      ({ sections }) => sections.pop(),
      ({ sections }) => (sections[0].entries[0].items = [[7, 6]]),
    ];
    for (const damage of damages) {
      const resume = build(change(damage));
      expect(words(allText(resume)).sort()).toEqual(expected);
    }
  });

  it('esqueceu linhas demais ou não dividiu: resposta recusada', () => {
    expect(build(change((copy) => copy.sections.splice(1)))).toBeNull();
    expect(build({ sections: [] })).toBeNull();
    expect(build(null)).toBeNull();
    expect(build({ sections: 'texto' } as any)).toBeNull();
  });

  it('frase com endereço ou contato volta inteira e não pode ser mudada', () => {
    const resume = build(change((copy) => (copy.weakLines = [11, 15])));
    const item = resume.sections[1].entries[1].items[0];
    expect(item).toEqual({
      text: 'Mantive o site github.com/aroeira/site no ar.',
      itemId: null,
    });
    // O link do projeto não vira contato da pessoa.
    expect(resume.contact.links.map(({ label }) => label)).toEqual([
      'LinkedIn',
    ]);
  });

  it('mudam o perfil, os trechos fracos e os que têm pergunta', () => {
    const { items, questions, sections } = build(answer, [
      { line: 13, kind: 'QUANTITY', text: 'Quantos testes você escreveu?' },
      { line: 13, kind: 'TOOL', text: 'Com o que você escreveu os testes?' },
      { line: 17, kind: 'QUANTITY', text: 'Quantas linguagens?' },
      { line: 11, kind: 'TOOL', text: 'Você usou Docker na tela de pedidos?' },
      { line: 77, kind: 'QUANTITY', text: 'Quantas pessoas?' },
    ]);
    expect(items.map(({ originalText }) => originalText)).toEqual([
      'Desenvolvedora com foco em sistemas de logística e gestão.',
      'Fiz a tela de pedidos em React e ajudei a equipe de entregas.',
      'Escrevi testes para o módulo de cobrança.',
    ]);
    expect(questions).toEqual([
      {
        itemId: items[2].id,
        kind: 'QUANTITY',
        text: 'Quantos testes você escreveu?',
      },
    ]);
    expect(sections[1].entries[0].items[0].itemId).toBe(items[1].id);
    // A frase só pode usar nomes do próprio emprego; o perfil, do currículo.
    expect(items[1].answerScope).toContain('Rota Clara');
    expect(items[1].answerScope).not.toContain('Python');
    expect(items[0].answerScope).toContain('Python');
  });

  it('no máximo cinco perguntas', () => {
    const lines = Array.from(
      { length: 9 },
      (_, i) => `Cuidei do setor ${'abcdefghi'[i]} da loja`,
    );
    const plain = buildResumeText({ pages: 1, lines, links: [] });
    const { questions } = buildResume(
      {
        sections: [
          {
            type: 'EXPERIENCE',
            entries: [{ items: lines.map((_, i) => [i + 1, i + 1]) }],
          },
        ],
      },
      lines.map((_, i) => ({
        line: i + 1,
        kind: 'QUANTITY',
        text: 'Quantas pessoas no setor?',
      })),
      { lines, contact: sourceContact(plain) },
    );
    expect(questions).toHaveLength(5);
  });

  it('habilidade pedida na vaga vai para a frente, sem entrar nem sair nada', () => {
    const { sections } = build(answer, [], 'Buscamos Python, SQL e Kafka.');
    expect(sections[2].entries[0].items[0].text).toBe(
      'Linguagens: Python, SQL (PostgreSQL, MySQL), TypeScript, Go.',
    );
  });

  it('acha o nome pela IA quando o código não reconheceu', () => {
    const lines = ['maria da silva', ...LINES.slice(1)];
    const read = buildResumeText({ pages: 1, lines, links: [] });
    const resume = buildResume(answer, [], {
      lines: read.hidden,
      contact: sourceContact(read),
    });
    expect(resume.contact.name).toBe('maria da silva');
  });

  it('cargo na mesma linha do nome vira o título', () => {
    const lines = ['Marina Lobato | Enfermeira', ...LINES.slice(2)];
    const read = buildResumeText({ pages: 1, lines, links: [] });
    const structure = {
      nameLine: 1,
      sections: [
        { type: 'OTHER', titleLine: 4, entries: [{ items: [[5, 18]] }] },
      ],
    };
    const resume = buildResume(structure, [], {
      lines: read.hidden,
      contact: sourceContact(read),
    });
    expect(resume.contact).toMatchObject({
      name: 'Marina Lobato',
      title: 'Enfermeira',
    });
  });
});
