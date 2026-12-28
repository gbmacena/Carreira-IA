# CarreiraAI

Envie seu currículo em PDF e receba uma avaliação feita por IA: nota por critério, nível estimado e o que melhorar. Se você colar o anúncio de uma vaga, o currículo também é comparado com ela.

[Site](https://carreira-ia.vercel.app) · [Documentação da API](https://carreira-ia.onrender.com/api)

## Telas

### Página inicial

![Página inicial, com uma frase de currículo riscada e a versão melhor ao lado](previews/landing-page.png)

### Painel

![Painel com o envio do currículo e a lista de análises](previews/dashboard.png)

### Resultado

![Resultado da análise, com a nota geral e a nota de cada critério](previews/score.png)

## O que faz

- Lê currículos em PDF de até 5 MB, com texto selecionável
- Dá nota de 0 a 100 para formatação, clareza, experiência, habilidades e impacto
- Estima o nível: Estágio, Júnior, Pleno ou Sênior
- Compara com uma vaga: aderência, lacunas e palavras que faltam
- Guarda o histórico de análises de cada conta

## Como funciona

1. A API recebe o PDF, confere o conteúdo do arquivo e põe a análise em uma fila no Redis, com BullMQ.
2. O worker extrai o texto e troca e-mail, telefone, CPF, CEP e links por marcadores.
3. O Gemini devolve as notas e os comentários em JSON.
4. O backend confere o formato e as notas, calcula a nota geral e grava no PostgreSQL.
5. O painel consulta o andamento a cada 3 segundos e mostra o resultado.

## Decisões técnicas

- **Fila em vez de espera.** A resposta da IA demora, então o envio termina na hora e a análise segue em segundo plano.
- **A IA não calcula a nota geral.** Ela avalia cada critério; a média ponderada é feita no código, com os pesos da tabela abaixo.
- **Resposta da IA é conferida.** Formato errado ou nota fora de 0 a 100 vira falha com aviso, e não um resultado inventado.
- **Modelo reserva.** Se o modelo principal está cheio, lento ou sem cota, a análise tenta de novo em um mais leve.
- **Contatos são ocultados.** O backend troca e-mail, telefone, CPF, CEP e links por marcadores antes do envio ao Gemini.

### Peso de cada critério

O peso muda com o nível que a pessoa marcou:

| Critério | Estágio | Júnior | Pleno | Sênior |
| --- | --- | --- | --- | --- |
| Formatação | 20% | 15% | 8% | 5% |
| Clareza | 25% | 20% | 12% | 10% |
| Experiência | 5% | 20% | 35% | 35% |
| Habilidades | 30% | 20% | 15% | 15% |
| Impacto | 20% | 25% | 30% | 35% |

## Privacidade

O nome e o resto do texto do currículo vão para o Gemini. No plano gratuito, o Google pode usar esse conteúdo para melhorar os produtos dele, com leitura por pessoas. Se isso for um problema, use um currículo de teste.

## Tecnologias

- **Frontend:** Next.js 14, TypeScript, Tailwind CSS, shadcn/ui, React Hook Form e Zod
- **Backend:** NestJS, TypeScript, Prisma, PostgreSQL, BullMQ, Redis, JWT e Swagger
- **IA:** Google Gemini
- **Qualidade:** Jest, ESLint, Docker e GitHub Actions

## Como rodar

Você precisa de Docker com Docker Compose e de uma [chave do Gemini](https://aistudio.google.com/apikey).

```bash
git clone https://github.com/gbmacena/Carreira-IA.git
cd Carreira-IA
cp backend/.env.example .env
```

Preencha no `.env`:

| Variável | O que é |
| --- | --- |
| `JWT_SECRET` e `JWT_REFRESH_SECRET` | Um valor para cada, gerado com `openssl rand -base64 32` |
| `GEMINI_API_KEY` | A chave do Gemini |

```bash
docker-compose up -d
```

O site abre em `http://localhost:3000` e a documentação da API em `http://localhost:3001/api`. Cada conta pode enviar até 3 currículos por dia.

### Sem Docker para o código

Só o banco e o Redis ficam no Docker:

```bash
docker-compose up -d --wait postgres redis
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

### Testes

Rode `npm install` em `backend` e em `frontend`. Os testes e2e precisam do banco e do Redis no ar.

```bash
npm run test
```

## Licença

MIT. Veja o arquivo [LICENSE](LICENSE).

## Autor

Desenvolvido por **Gabriel Macena**
