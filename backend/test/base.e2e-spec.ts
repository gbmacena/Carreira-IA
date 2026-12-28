import Redis from 'ioredis';
import { REDIS } from '../src/redis/redis.module';
import { createAccount, sendResume, startApp, TestApp } from './helpers';
import { buildPdf } from './pdf';

describe('Base (e2e)', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await startApp();
  });
  afterAll(() => t.close());

  it('cria conta, entra e abre os próprios dados', async () => {
    const email = 'pessoa@teste.local';
    const password = 'senha-de-teste';
    const created = await t
      .http()
      .post('/auth/register')
      .send({ name: 'Pessoa de Teste', email, password })
      .expect(201);

    const { body } = await t
      .http()
      .post('/auth/login')
      .send({ email, password })
      .expect(200);
    await t
      .http()
      .get('/auth/me')
      .auth(body.accessToken, { type: 'bearer' })
      .expect(200, {
        id: created.body.user.id,
        name: 'Pessoa de Teste',
        email,
      });
    await t.http().get('/auth/me').expect(401);
  });

  it('aplica no teste as mesmas regras de entrada da API', async () => {
    await t
      .http()
      .post('/auth/login')
      .send({ email: 'a@teste.local', password: 'x', extra: 1 })
      .expect(400);
  });

  // Fica por último: derruba a conexão com o Redis.
  it('caractere nulo é recusado em qualquer entrada, sem erro 500', async () => {
    const { token } = await createAccount(t);
    const bearer = { type: 'bearer' } as const;
    const answers = {
      cadastro: await t.http().post('/auth/register').send({
        name: 'Ana\u0000 Lima',
        email: 'ana.nula@example.com',
        password: 'senha-de-teste',
      }),
      vaga: await sendResume(t, { id: '', token }, buildPdf([['Ana Lima']]), {
        jobDescription: 'Vaga\u0000 de vendas',
      }),
      rota: await t.http().get('/analyses/%00').auth(token, bearer),
      curriculo: await t
        .http()
        .get('/analyses/a%00/resume')
        .auth(token, bearer),
      resposta: await t
        .http()
        .patch('/analyses/a/resume/items/b')
        .auth(token, bearer)
        .send({ decision: 'EDITED', editedText: 'Fiz\u0000' }),
    };
    expect(
      Object.entries(answers).filter(([, { status }]) => status !== 400),
    ).toEqual([]);
    expect(answers.vaga.body.message).toBe(
      'O texto tem um caractere inválido. Apague e digite de novo.',
    );
  });

  it('/health confere banco e Redis e responde 503 se um cair', async () => {
    const { body } = await t.http().get('/health').expect(200);
    expect(body.checks).toEqual({ database: 'ok', redis: 'ok' });

    t.app.get<Redis>(REDIS).disconnect();
    const down = await t.http().get('/health').expect(503);
    expect(down.body.checks).toEqual({ database: 'ok', redis: 'down' });
  });
});
