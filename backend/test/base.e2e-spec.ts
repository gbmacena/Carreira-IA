import Redis from 'ioredis';
import { REDIS } from '../src/redis/redis.module';
import { createAccount, startApp, TestApp } from './helpers';

describe('Base (e2e)', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await startApp();
  });
  afterAll(() => t.close());

  it('cria conta, entra e abre os próprios dados', async () => {
    const account = await createAccount(t);

    const { body } = await t
      .http()
      .post('/auth/login')
      .send({ email: account.email, password: account.password })
      .expect(200);
    await t
      .http()
      .get('/auth/me')
      .auth(body.accessToken, { type: 'bearer' })
      .expect(200, {
        id: account.id,
        name: 'Pessoa de Teste',
        email: account.email,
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
  it('/health confere banco e Redis e responde 503 se um cair', async () => {
    const { body } = await t.http().get('/health').expect(200);
    expect(body.checks).toEqual({ database: 'ok', redis: 'ok' });

    t.app.get<Redis>(REDIS).disconnect();
    const down = await t.http().get('/health').expect(503);
    expect(down.body.checks).toEqual({ database: 'ok', redis: 'down' });
  });
});
