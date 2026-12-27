# 🤖 Assistente de Análise de Currículos com IA

<p align="center">
   <b>Projeto Fullstack: NestJS + Next.js + IA Generativa</b>
</p>

Sistema para análise automatizada de currículos utilizando IA, desenvolvido com NestJS, Next.js e a API do Google Gemini.

## 🖼️ Previews

Veja abaixo algumas telas da aplicação:

<p align="center">
   <img src="previews/landing-page.png" alt="Página inicial, com uma frase de currículo riscada e a versão melhor ao lado" width="700" />
   <br/>
   <img src="previews/dashboard.png" alt="Painel com o envio do currículo e a lista de análises" width="700" />
   <br/>
   <img src="previews/score.png" alt="Resultado da análise, com a nota geral e a nota de cada critério" width="700" />
</p>

---

## 🌐 Acesso ao Projeto Online

- **Frontend:** [https://carreira-ia.vercel.app](https://carreira-ia.vercel.app)
- **Backend:** [https://carreira-ia.onrender.com/api](https://carreira-ia.onrender.com)
- **API Swagger:** [https://carreira-ia.onrender.com/api](https://carreira-ia.onrender.com/api)

---

## 📋 Sobre o Projeto

Este projeto oferece uma plataforma completa para análise de currículos, em que a pessoa envia o próprio currículo e recebe uma avaliação feita por inteligência artificial. O sistema gera uma nota para cada critério, estima o nível de senioridade e, se a pessoa colar o anúncio de uma vaga, compara o currículo com ela.

### ✨ Funcionalidades

- 📄 **Upload e Processamento de Currículos** em PDF de até 5 MB, com texto selecionável
- 🧠 **Análise por IA** com o Google Gemini
- 📊 **Scores Detalhados** em cinco critérios:
  - Formatação
  - Clareza
  - Experiência
  - Habilidades
  - Impacto
- 🎯 **Estimativa de Nível** (Estágio, Júnior, Pleno, Sênior)
- 📌 **Comparação com uma vaga**: aderência, lacunas e palavras que faltam
- 📈 **Histórico de Análises**
- 🔐 **Sistema de Autenticação** JWT com refresh tokens
- ⚡ **Processamento Assíncrono** com filas (BullMQ)
- 🔄 **Atualização automática** do status das análises, a cada 3 segundos

## 🛠️ Tecnologias Principais

### Backend

- **[NestJS](https://nestjs.com/)** - Framework Node.js progressivo
- **[TypeScript](https://www.typescriptlang.org/)** - Superset JavaScript tipado
- **[Prisma](https://www.prisma.io/)** - ORM moderno para Node.js
- **[PostgreSQL](https://www.postgresql.org/)** - Banco de dados relacional
- **[BullMQ](https://docs.bullmq.io/)** - Sistema de filas para processamento assíncrono
- **[Redis](https://redis.io/)** - Cache e gerenciamento de filas
- **[Passport JWT](http://www.passportjs.org/)** - Autenticação com tokens
- **[pdf-parse](https://www.npmjs.com/package/pdf-parse)** - Extração de texto de PDFs
- **[Swagger](https://swagger.io/)** - Documentação interativa da API

### Frontend

- **[Next.js 14](https://nextjs.org/)** - Framework React com SSR
- **[React 18](https://react.dev/)** - Biblioteca JavaScript para UI
- **[TypeScript](https://www.typescriptlang.org/)** - Tipagem estática
- **[Tailwind CSS](https://tailwindcss.com/)** - Framework CSS utility-first
- **[Shadcn/ui](https://ui.shadcn.com/)** - Componentes acessíveis e modernos
- **[Axios](https://axios-http.com/)** - Cliente HTTP
- **[React Hook Form](https://react-hook-form.com/)** - Gerenciamento de formulários
- **[Zod](https://zod.dev/)** - Validação de schemas

### IA & APIs

- **[Google Gemini](https://aistudio.google.com/docs)** - Modelo `gemini-3.8-flash`, com resposta em JSON validada antes de gravar

### DevOps

- **[Docker](https://www.docker.com/)** - Containerização
- **[Docker Compose](https://docs.docker.com/compose/)** - Orquestração de containers

---

## 📁 Estrutura do Projeto

```
├── backend/                      # API NestJS
│   ├── src/
│   │   ├── analysis/             # Módulo de análise de currículos (serviços, controller, processor)
│   │   ├── auth/                 # Autenticação e autorização
│   │   ├── health/               # Health check
│   │   ├── prisma/               # Cliente Prisma
│   │   ├── shared/               # Utilitários, tipos e middlewares
│   │   ├── upload/               # Upload de arquivos
│   │   ├── app.module.ts         # Módulo principal
│   │   ├── main.ts               # Bootstrap da API
│   │   └── worker.ts             # Worker BullMQ
│   ├── prisma/
│   │   ├── schema.prisma         # Schema do banco de dados
│   │   └── migrations/           # Migrations do Prisma
│   ├── uploads/                  # Currículos enviados
│   ├── test/                     # Testes e2e
│   ├── .env.example              # Template de variáveis de ambiente
│   ├── package.json
│   └── Dockerfile
│
├── frontend/                     # Interface Next.js
│   ├── app/                      # App Router (Next.js 14)
│   │   ├── dashboard/            # Área logada
│   │   ├── login/                # Página de login
│   │   ├── register/             # Página de registro
│   │   ├── layout.tsx            # Layout global
│   │   └── page.tsx              # Landing page
│   ├── components/               # Componentes React
│   │   ├── Analysis/             # Componentes de análise
│   │   ├── Dashboard/            # Componentes do dashboard
│   │   ├── ui/                   # Componentes base (shadcn/ui)
│   │   ├── LoadingSpinner.tsx
│   │   └── ProtectedRoute.tsx
│   ├── constants/                # Constantes globais
│   ├── context/                  # Contextos React
│   ├── hooks/                    # Hooks customizados
│   ├── lib/                      # Utilitários e API client
│   ├── types/                    # Tipos TypeScript
│   ├── utils/                    # Funções utilitárias
│   ├── package.json
│   └── Dockerfile
│
├── docker-compose.yml            # Configuração Docker
└── README.md                     # Este arquivo
```

## 🚀 Como Executar

### Pré-requisitos

- Node.js 20+
- Docker e Docker Compose
- Chave da API do Gemini, gratuita

### Scripts de Desenvolvimento

Depois de configurar o `.env` (passos 1 e 2 abaixo). Os testes e o lint pedem `npm install` em `backend` e em `frontend`, e os testes e2e pedem banco e Redis no ar.

```bash
# Iniciar desenvolvimento completo
npm run dev

# Parar serviços
npm run dev:down

# Ver logs
npm run dev:logs

# Executar todos os testes
npm run test

# Executar lint em todo o projeto
npm run lint

# Limpar volumes e containers
npm run clean
```

### 1. Clone o Repositório

```bash
git clone <url-do-repositorio>
```

### 2. Configure as Variáveis de Ambiente

```bash
# Na raiz do projeto, copie o arquivo de exemplo
cp backend/.env.example .env

# Edite o .env e preencha as variáveis obrigatórias
nano .env
```

**Variáveis obrigatórias:**

```env
# JWT: gere um valor para cada com `openssl rand -base64 32`
JWT_SECRET=
JWT_REFRESH_SECRET=

# IA: crie a chave em https://aistudio.google.com/apikey
GEMINI_API_KEY=
```

As outras já vêm com valores que funcionam no computador. `GEMINI_MODEL` troca o modelo, se for preciso.

### 3. Inicie os Serviços com Docker

```bash
# Inicia todos os containers (backend, worker, frontend, postgres, redis)
docker-compose up -d

# Acompanhe os logs
docker-compose logs -f
```

### 4. Acesse a Aplicação

- **Frontend**: [http://localhost:3000](http://localhost:3000)
- **Backend API**: [http://localhost:3001](http://localhost:3001)
- **Banco de Dados**: localhost:5433
- **Swagger (API Docs)**: [http://localhost:3001/api](http://localhost:3001/api)

### 5. Crie uma Conta

1. Acesse http://localhost:3000
2. Clique em "Criar conta" e preencha seus dados
3. Envie um currículo em PDF. São até 5 envios por dia para cada conta.

## 🔧 Comandos Úteis

### Docker

```bash
# Parar todos os serviços
docker-compose down

# Reiniciar um serviço específico
docker-compose restart backend

# Ver logs de um serviço
docker-compose logs -f backend
docker-compose logs -f frontend

# Rebuild após mudanças
docker-compose up -d --build

# Executar migrations
docker-compose exec backend npx prisma migrate dev
```

### Desenvolvimento Local (sem Docker)

Banco e Redis podem vir do Docker. A API e o worker leem o `.env` da pasta `backend`.

```bash
docker-compose up -d --wait postgres redis
cp .env backend/.env
```

#### Backend:

```bash
cd backend
npm install
npx prisma generate
npx prisma migrate deploy
npm run start:dev        # API, que também processa a fila
npm run start:worker     # Worker separado (opcional, em outro terminal)
```

#### Frontend:

```bash
cd frontend
npm install
npm run dev
```

## 📊 Fluxo de Análise

1. **Upload**: Usuário faz upload de um currículo em PDF
2. **Fila**: Análise é adicionada à fila do BullMQ
3. **Extração**: Worker extrai o texto do PDF e oculta e-mail, telefone, CPF, CEP e links
4. **IA**: Gemini dá uma nota por critério, estima o nível e escreve os comentários
5. **Conferência**: Resposta fora do formato ou nota fora de 0 a 100 vira falha, com aviso
6. **Resultado**: Usuário visualiza análise detalhada

## 🎯 Critérios de Avaliação

Cada critério recebe uma nota de 0 a 100. A nota geral é a média ponderada, e o peso muda com o nível que a pessoa marcou:

| Critério | O que avalia | Estágio | Júnior | Pleno | Sênior |
| --- | --- | --- | --- | --- | --- |
| Formatação | Layout, estrutura e leitura por sistemas | 20% | 15% | 8% | 5% |
| Clareza | Se dá para entender o que a pessoa fez | 25% | 20% | 12% | 10% |
| Experiência | Trajetória para o nível avaliado | 5% | 20% | 35% | 35% |
| Habilidades | Conhecimento técnico | 30% | 20% | 15% | 15% |
| Impacto | Resultados do trabalho | 20% | 25% | 30% | 35% |

O nível estimado vem da leitura que a IA faz do currículo, não da nota. A triagem automática (ATS) tem uma nota à parte.

## 🔐 Segurança

- ✅ Autenticação JWT com refresh tokens
- ✅ Senhas hasheadas com bcrypt
- ✅ Validação de entrada com class-validator
- ✅ CORS configurado
- ✅ Variáveis de ambiente protegidas
- ✅ Limite de tentativas de login e de cadastro por minuto
- ✅ Conferência do conteúdo do PDF, não só da extensão

### Privacidade

Antes de enviar o currículo ao Gemini, o backend troca e-mail, telefone, CPF, CEP e links pessoais por marcadores. O nome da pessoa e o resto do texto continuam indo. No plano gratuito, o Google pode usar o conteúdo para melhorar seus produtos, com leitura por pessoas: use um currículo de teste se isso for um problema.

---

## 📝 Licença

Este projeto está sob a licença MIT. Veja o arquivo `LICENSE` para mais detalhes.

---

## 🚀 CI/CD

Este projeto utiliza GitHub Actions para Continuous Integration.

### Workflows Disponíveis

- **Backend CI** (`.github/workflows/backend-ci.yml`): Executa testes unitários, e2e e lint do backend
- **Frontend CI** (`.github/workflows/frontend-ci.yml`): Executa testes unitários, lint e build do frontend
- **Docker Build** (`.github/workflows/docker.yml`): Build e push das imagens Docker de desenvolvimento para GitHub Container Registry

### Como Usar

1. **Push para main/develop**: Dispara testes automáticos
2. **Pull Requests**: Validação automática de código
3. **Merge na main e pull requests**: Build e push de imagens Docker

### Imagens Docker

As imagens rodam em modo de desenvolvimento e são publicadas no GitHub Container Registry:

- `ghcr.io/{usuario}/{repo}/backend:latest`
- `ghcr.io/{usuario}/{repo}/frontend:latest`

### Secrets Necessários

Para o workflow de Docker funcionar, configure no repositório:

- `GITHUB_TOKEN` (automático)

---

## 👤 Autor

Gabriel Macena

Espero que tenha gostado do projeto! Qualquer dúvida ou sugestão, fique à vontade para abrir uma issue ou entrar em contato.
