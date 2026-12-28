import { ResumeContent } from '../src/resume/resume-content';

/** Pessoa e empresas inventadas. É o currículo dos visuais aprovados. */
export const exampleResume: ResumeContent = {
  contact: {
    name: 'Marina Lobato',
    title: 'Desenvolvedora Full Stack',
    city: 'Florianópolis, SC',
    phone: '(48) 90000-0000',
    email: 'marina@example.com',
    links: [
      {
        label: 'LinkedIn',
        url: 'https://example.com/linkedin',
      },
      {
        label: 'GitHub',
        url: 'https://example.com/github',
      },
    ],
  },
  sections: [
    {
      type: 'PROFILE',
      title: 'Resumo profissional',
      entries: [
        {
          org: null,
          role: null,
          period: null,
          detail: null,
          items: [
            {
              text: 'Desenvolvedora Full Stack com 6 anos de experiência em sistemas de logística e gestão, do banco de dados à tela. Trabalho principalmente com TypeScript, NestJS, React e PostgreSQL. No emprego atual, cuido do módulo de entregas, usado por 38 transportadoras, e reviso o código de 2 pessoas da equipe.',
              strong: [
                '6 anos de experiência',
                'TypeScript, NestJS, React e PostgreSQL',
                '38 transportadoras',
                '2 pessoas',
              ],
            },
          ],
        },
      ],
    },
    {
      type: 'SKILLS',
      title: 'Habilidades',
      entries: [
        {
          org: null,
          role: null,
          period: null,
          detail: null,
          items: [
            {
              text: 'Linguagens: TypeScript, JavaScript, Python, SQL',
            },
            {
              text: 'Back-end: Node.js, NestJS, Prisma, REST, WebSockets',
            },
            {
              text: 'Front-end: React, Next.js, Tailwind CSS, React Hook Form',
            },
            {
              text: 'Banco e filas: PostgreSQL, Redis, BullMQ',
            },
            {
              text: 'Infraestrutura: Docker, GitHub Actions, AWS (S3, EC2)',
            },
            {
              text: 'Testes: Jest, React Testing Library, Cypress',
            },
          ],
        },
      ],
    },
    {
      type: 'EXPERIENCE',
      title: 'Experiência profissional',
      entries: [
        {
          org: 'Rota Clara Sistemas',
          role: 'Desenvolvedora Full Stack',
          period: 'mar. 2023 – atual',
          detail: null,
          items: [
            {
              text: 'Reescrevi a consulta de entregas do painel, que passou de 4,2 segundos para 600 ms com índices no PostgreSQL e paginação por cursor.',
              strong: [
                'Reescrevi a consulta de entregas',
                '4,2 segundos',
                '600 ms',
              ],
            },
            {
              text: 'Levei a importação de planilhas para uma fila com BullMQ e Redis. Arquivos de até 50 mil linhas deixaram de travar a tela do operador.',
              strong: [
                'Levei a importação de planilhas para uma fila',
                '50 mil linhas',
              ],
            },
            {
              text: 'Criei o rastreio de entrega em tempo real com WebSockets, hoje usado por 38 transportadoras.',
              strong: ['38 transportadoras'],
            },
            {
              text: 'Montei os testes de ponta a ponta do módulo de cobrança com Cypress, que rodam a cada pull request no GitHub Actions.',
            },
            {
              text: 'Reviso o código e acompanho o trabalho de 2 desenvolvedores em início de carreira.',
              strong: ['2 desenvolvedores'],
            },
          ],
        },
        {
          org: 'Contábil Aroeira',
          role: 'Desenvolvedora Back-end',
          period: 'jan. 2021 – fev. 2023',
          detail: null,
          items: [
            {
              text: 'Desenvolvi a API de emissão de notas em NestJS, integrada a 3 prefeituras com formatos diferentes.',
              strong: ['Desenvolvi a API de emissão de notas', '3 prefeituras'],
            },
            {
              text: 'Reduzi de 2 dias para 3 horas o fechamento mensal, trocando a conferência manual por uma rotina que aponta só as diferenças.',
              strong: ['2 dias', '3 horas'],
            },
            {
              text: 'Separei as permissões por escritório, para que cada contador veja apenas os próprios clientes.',
            },
            {
              text: 'Escrevi testes com Jest para as regras de imposto antes de cada mudança de alíquota.',
            },
          ],
        },
        {
          org: 'Estúdio Maré Baixa',
          role: 'Estagiária de Desenvolvimento',
          period: 'fev. 2020 – dez. 2020',
          detail: null,
          items: [
            {
              text: 'Construí páginas em React a partir dos desenhos da equipe de design, com atenção a celular e leitor de tela.',
            },
            {
              text: 'Corrigi defeitos de um sistema de reservas em Node.js e escrevi o guia de instalação que a equipe usa.',
            },
          ],
        },
      ],
    },
    {
      type: 'PROJECTS',
      title: 'Projetos',
      entries: [
        {
          org: 'Horta Vizinha',
          role: 'Troca de mudas e colheitas entre vizinhos',
          period: '2025',
          detail: null,
          items: [
            {
              text: 'Mapa com busca por distância, feito com PostgreSQL e PostGIS, e reserva que impede duas pessoas de pegarem o mesmo item.',
            },
            {
              text: 'Tecnologias: Next.js, NestJS, PostgreSQL, PostGIS, Docker.',
              strong: ['Next.js, NestJS, PostgreSQL, PostGIS, Docker'],
            },
          ],
        },
        {
          org: 'Caderno de Ensaio',
          role: 'Organizador de repertório para bandas',
          period: '2024',
          detail: null,
          items: [
            {
              text: 'Lista de músicas que funciona sem internet e sincroniza quando a conexão volta, sem perder a edição de ninguém.',
            },
            {
              text: 'Tecnologias: React, TypeScript, IndexedDB, Node.js, Jest.',
              strong: ['React, TypeScript, IndexedDB, Node.js, Jest'],
            },
          ],
        },
      ],
    },
    {
      type: 'EDUCATION',
      title: 'Formação',
      entries: [
        {
          role: 'Análise e Desenvolvimento de Sistemas',
          org: 'Faculdade Serra do Mar',
          period: '2019 – 2021',
          detail: null,
          items: [],
        },
        {
          role: 'Curso de Arquitetura de Software',
          org: 'Escola Trilho',
          period: '2024',
          detail: null,
          items: [],
        },
        {
          role: 'Curso de Testes Automatizados',
          org: 'Escola Trilho',
          period: '2022',
          detail: null,
          items: [],
        },
      ],
    },
    {
      type: 'LANGUAGES',
      title: 'Idiomas',
      entries: [
        {
          org: null,
          role: null,
          period: null,
          detail: null,
          items: [
            {
              text: 'Português (nativo), Inglês (avançado), Espanhol (básico)',
            },
          ],
        },
      ],
    },
  ],
};
