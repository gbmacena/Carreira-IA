# CarreiraAI

Envie seu currículo em PDF e receba uma nota por critério, perguntas sobre o que falta e uma versão nova de cada frase fraca. Você confere o antes e o depois e baixa o currículo pronto.

[Site](https://carreira-ia.vercel.app) · [Documentação da API](https://carreira-ia.onrender.com/api)

![Página inicial, com uma frase de currículo riscada e a versão melhor ao lado](previews/landing-page.png)

## Telas

### Notas

![Nota geral 63 circulada e as notas de formatação, clareza, experiência, habilidades e impacto](previews/score.png)

### Perguntas

![Perguntas sobre o currículo, com a frase de origem ao lado de cada uma](previews/questions.png)

### Antes e depois

![Frases antigas riscadas, com a versão nova embaixo e os botões aceitar, manter a original e editar](previews/before-after.png)

### Visuais

![Os três visuais do currículo: clássico, compacto e detalhado](previews/templates.png)

## O que faz

- Lê currículos em PDF de até 5 MB, com texto selecionável
- Dá nota de 0 a 100 para formatação, clareza, experiência, habilidades e impacto
- Compara com uma vaga: aderência, lacunas e palavras que faltam
- Faz até cinco perguntas sobre dados que o currículo não conta
- Reescreve as frases fracas, e a pessoa aceita, edita ou mantém a original
- Gera o currículo novo em PDF, em três visuais

## Como funciona

1. A API extrai o texto do PDF, esconde nome e contatos e põe a análise em uma fila no Redis.
2. O worker, que processa a fila, pede ao Gemini as notas, a divisão em seções e as perguntas.
3. A pessoa responde o que souber, e uma segunda chamada reescreve as frases.
4. O backend compara cada frase nova com a original e com a resposta. Se achar algo inventado, fica a original.
5. A pessoa confere o antes e o depois, escolhe o visual e baixa o PDF.

[Desenho da arquitetura](docs/arquitetura.svg)

## Decisões técnicas

- **A IA não tem a palavra final.** O código recusa a frase que traz número, ferramenta, cargo ou resultado novo, ou que muda o tempo do verbo.
- **A IA aponta linhas, não copia o texto.** Ela divide o currículo pelo número de cada linha, e o texto vem sempre do original.
- **A nota geral é calculada no código.** A IA avalia cada critério, e os pesos mudam com o nível que a pessoa marcou.
- **A cota é reservada antes da chamada.** Um script no Redis confere e soma de uma vez, e pedidos simultâneos não passam do limite.
- **Sem cota, a análise espera.** Ela tenta outro modelo e, se todos acabaram, volta para a fila até a cota renovar.
- **O PDF não fica guardado.** O enviado só existe durante a leitura, e o novo é montado a cada download.

## Privacidade

Nome, e-mail, telefone, CPF, CEP e links são trocados por marcadores antes do envio ao Gemini, mas um nome em formato incomum pode passar. O resto do texto vai. No plano gratuito, o Google pode usar esse conteúdo para melhorar os produtos dele, com leitura por pessoas. Se isso for um problema, use um currículo de teste.

## Tecnologias

- **Frontend:** Next.js 14, React 18, TypeScript, Tailwind CSS, React Hook Form e Zod
- **Backend:** NestJS 10, Prisma, PostgreSQL 15, Redis, BullMQ, PDFKit e JWT
- **IA:** Google Gemini, com o 3.5 Flash Lite na leitura e o 3.6 Flash na reescrita
- **Testes:** Jest e Testing Library

## Como rodar

Você precisa do Docker e de uma [chave do Gemini](https://aistudio.google.com/apikey).

```bash
cp backend/.env.example .env
# Preencha JWT_SECRET, JWT_REFRESH_SECRET e GEMINI_API_KEY
docker compose up --build
```

O site abre em `http://localhost:3000` e a documentação da API em `http://localhost:3001/api`. Cada conta envia até 3 currículos por dia.

### Sem Docker para o código

Você precisa do Node.js 20.19 ou mais novo. Só o banco e o Redis ficam no Docker:

```bash
docker compose up -d --wait postgres redis
cp .env backend/.env
cd backend
npm install
npx prisma generate
npx prisma migrate deploy
npm run start:dev
```

Em outro terminal:

```bash
cd frontend
npm install
npm run dev
```

## Testes

```bash
cd backend
npm test
# Os e2e apagam dados: use um banco com "_test" no nome
export DATABASE_URL="postgresql://postgres:postgres@localhost:5433/carreira_ia_test"
export REDIS_URL="redis://localhost:6379/1"
npx prisma migrate deploy
npm run test:e2e

cd ../frontend
npm test
```

O GitHub Actions roda os testes nos pushes para a `main` e nos pull requests. O Gemini é simulado em todos eles.

## Licença

MIT. Veja o arquivo [LICENSE](LICENSE).

## Autor

Desenvolvido por **Gabriel Macena**
