import { RescueService } from '../src/analysis/rescue.service';
import { SessionService } from '../src/auth/session.service';
import { APP_CONFIG } from '../src/shared/config/app.config';
import { createAccount, startApp, TestApp } from './helpers';

type Account = Awaited<ReturnType<typeof createAccount>>;

describe('Sessão por cookie (e2e)', () => {
  let t: TestApp;
  let account: Account;
  let visitors = 0;

  beforeAll(async () => {
    process.env.TRUST_PROXY = '1';
    t = await startApp();
  });
  afterAll(async () => {
    delete process.env.TRUST_PROXY;
    await t.close();
  });
  beforeEach(async () => {
    account = await createAccount(t);
    // O cadastro já abre uma sessão, que atrapalharia as contagens.
    await t.prisma.refreshToken.deleteMany();
  });

  /** Cada pedido vem de outro IP, para não esbarrar no limite por IP. */
  const post = (path: string, cookie = '') =>
    t
      .http()
      .post(path)
      .set('X-Forwarded-For', `203.0.113.${++visitors}`)
      .set('Cookie', cookie);
  const login = (password = account.password) =>
    post('/auth/login').send({ email: account.email, password });
  const refresh = (cookie?: string) => post('/auth/refresh', cookie);
  const cookieOf = (response: { headers: Record<string, any> }): string =>
    response.headers['set-cookie'][0];
  const pairOf = (response: { headers: Record<string, any> }) =>
    cookieOf(response).split(';')[0];
  const passTolerance = () =>
    t.prisma.refreshToken.updateMany({
      where: { replacedAt: { not: null } },
      data: {
        replacedAt: new Date(
          Date.now() - APP_CONFIG.REFRESH_REUSE_TOLERANCE_MS - 1000,
        ),
      },
    });

  it('o token de renovação vai só no cookie', async () => {
    const response = await login().expect(200);
    expect(Object.keys(response.body).sort()).toEqual(['accessToken', 'user']);
    expect(cookieOf(response)).toMatch(
      /^carreira_sessao=ey[^;]+; Max-Age=604800/,
    );
    expect(cookieOf(response)).toMatch(/; HttpOnly; SameSite=Lax$/);
  });

  it('o banco guarda só o hash, que não serve para entrar', async () => {
    const cookie = pairOf(await login());
    const token = cookie.split('=')[1];
    const [row] = await t.prisma.$queryRaw<
      Record<string, unknown>[]
    >`SELECT * FROM refresh_tokens`;
    expect(Object.values(row)).not.toContain(token);
    expect(row.tokenHash).toMatch(/^[0-9a-f]{64}$/);

    await refresh(`carreira_sessao=${row.tokenHash}`).expect(401);
    await refresh(cookie).expect(200);
  });

  it('o cadastro também abre a sessão pelo cookie', async () => {
    const response = await post('/auth/register')
      .send({
        name: 'Pessoa Nova',
        email: 'nova@teste.local',
        password: 'senha-de-teste',
      })
      .expect(201);
    expect(response.body).not.toHaveProperty('refreshToken');
    await refresh(pairOf(response)).expect(200);
  });

  it('em produção o cookie só anda por HTTPS', async () => {
    const before = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      expect(cookieOf(await login())).toMatch(/; Secure/);
    } finally {
      process.env.NODE_ENV = before;
    }
  });

  it('renovar troca o cookie e devolve acesso e pessoa', async () => {
    const first = pairOf(await login());
    const response = await refresh(`outro=1; ${first}; mais=2`).expect(200);
    expect(pairOf(response)).not.toBe(first);
    expect(response.body.user).toEqual({
      id: account.id,
      name: 'Pessoa de Teste',
      email: account.email,
    });
    await t
      .http()
      .get('/auth/me')
      .auth(response.body.accessToken, { type: 'bearer' })
      .expect(200);
  });

  it('duas abas renovam juntas, e as duas continuam', async () => {
    const cookie = pairOf(await login());
    const both = await Promise.all([refresh(cookie), refresh(cookie)]);
    expect(both.map(({ status }) => status)).toEqual([200, 200]);
    expect(pairOf(both[0])).not.toBe(pairOf(both[1]));
    for (const response of both) await refresh(pairOf(response)).expect(200);
    // A aba que chega logo depois ainda manda o cookie trocado.
    await refresh(cookie).expect(200);
  });

  it('token copiado e usado depois encerra a sessão, só a dele', async () => {
    const stolen = pairOf(await login());
    const otherDevice = pairOf(await login());
    const current = pairOf(await refresh(stolen).expect(200));
    await passTolerance();

    const denied = await refresh(stolen).expect(401);
    expect(cookieOf(denied)).toMatch(
      /^carreira_sessao=;.*Expires=Thu, 01 Jan 1970/,
    );
    await refresh(current).expect(401);
    await refresh(otherDevice).expect(200);
  });

  it('sair vale para as outras abas da mesma sessão', async () => {
    const cookie = pairOf(await login());
    const otherTab = pairOf(await refresh(cookie));
    const out = await post('/auth/logout', cookie).expect(204);
    expect(cookieOf(out)).toMatch(/^carreira_sessao=;/);
    await refresh(otherTab).expect(401);
    await post('/auth/logout').expect(204);
  });

  it('sair no mesmo instante de uma renovação não deixa sessão viva', async () => {
    const sessions = t.app.get(SessionService);
    const alive: number[] = [];
    for (let round = 0; round < 40; round++) {
      const { refreshToken } = await sessions.open(account.id);
      // Pausas diferentes, para a saída cair em cada ponto da renovação.
      const pause = new Promise((done) => setTimeout(done, (round % 10) * 0.7));
      await Promise.all([
        sessions.renew(refreshToken).catch(() => null),
        pause.then(() => sessions.close(refreshToken)),
      ]);
      alive.push(await t.prisma.refreshToken.count());
    }
    expect(alive.filter((count) => count > 0)).toEqual([]);
  });

  it('recusa cookie ausente, falso ou vencido', async () => {
    await refresh().expect(401);
    await refresh('carreira_sessao=qualquer').expect(401);
    const cookie = pairOf(await login());
    await t.prisma.refreshToken.updateMany({
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await refresh(cookie).expect(401);
  });

  it('o resgate apaga só os vencidos', async () => {
    await login();
    await t.prisma.refreshToken.updateMany({
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const valid = pairOf(await login());
    await t.app.get(RescueService).run();
    expect(await t.prisma.refreshToken.count()).toBe(1);
    await refresh(valid).expect(200);
  });

  it('trocar de IP não dá mais tentativas de senha na mesma conta', async () => {
    const tries = [];
    for (let i = 0; i < 11; i++) tries.push((await login('errada')).status);
    expect(tries).toEqual([...Array(10).fill(401), 429]);

    const other = await createAccount(t);
    await post('/auth/login')
      .send({ email: other.email, password: other.password })
      .expect(200);
  });
});
