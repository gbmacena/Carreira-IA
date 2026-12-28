import { PrismaClient } from '@prisma/client';
import { execFileSync } from 'child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import * as path from 'path';
import { RescueService } from '../src/analysis/rescue.service';
import { SessionService } from '../src/auth/session.service';
import { requireTestDatabase, startApp, TestApp } from './helpers';

const BACKEND = path.join(__dirname, '..');
/** As migrações desta data em diante são as novas. */
const FIRST_NEW_MIGRATION = '20261227220000';
const EMAIL = 'antiga@teste.local';

/** Banco como estava no ar, com análises gravadas, recebendo a migração nova. */
describe('Migração em banco com dados antigos (e2e)', () => {
  const originalUrl = process.env.DATABASE_URL;
  const url = new URL(originalUrl);
  url.searchParams.set('schema', 'antes_da_migracao');

  let prisma: PrismaClient;
  let folder: string;
  let t: TestApp;
  let token: string;

  const migrate = () =>
    execFileSync(
      path.join(BACKEND, 'node_modules/.bin/prisma'),
      ['migrate', 'deploy', '--schema', 'prisma/schema.prisma'],
      { cwd: folder, stdio: 'pipe', env: { ...process.env } },
    );
  const open = (id: string) =>
    t.http().get(`/analyses/${id}`).auth(token, { type: 'bearer' });

  beforeAll(async () => {
    requireTestDatabase();
    process.env.DATABASE_URL = url.toString();
    prisma = new PrismaClient();
    await prisma.$executeRawUnsafe(
      'DROP SCHEMA IF EXISTS antes_da_migracao CASCADE',
    );

    folder = mkdtempSync(path.join(tmpdir(), 'migracao-'));
    const target = path.join(folder, 'prisma');
    cpSync(path.join(BACKEND, 'prisma'), target, {
      recursive: true,
      filter: (source) => {
        const [date] = source.match(/\d{14}(?=_)/) ?? [''];
        return date < FIRST_NEW_MIGRATION;
      },
    });
    migrate();

    await prisma.$executeRawUnsafe(
      `INSERT INTO users (id, name, email, password, "updatedAt")
       VALUES ('u1', 'Pessoa Antiga', '${EMAIL}', 'x', now())`,
    );
    await prisma.$executeRawUnsafe(
      `INSERT INTO refresh_tokens (id, token, "userId", "expiresAt")
       VALUES ('r1', 'token-antigo', 'u1', now() + interval '7 days')`,
    );
    const pdf = path.join(folder, 'antigo.pdf');
    writeFileSync(pdf, '%PDF-1.4');
    await prisma.$executeRawUnsafe(
      `INSERT INTO analyses (id, "userId", "fileName", "filePath", status,
         strengths, weaknesses, "jobMatch", "overallScore", "createdAt", "updatedAt")
       SELECT s.id, 'u1', s.id || '.pdf', '${pdf}', s.status::"AnalysisStatus",
         s.strengths::jsonb, '["ok"]', s.job::jsonb, 0,
         now() - interval '30 days', now() - interval '30 days'
       FROM (VALUES
         ('pronta', 'COMPLETED', '["a"]', NULL),
         ('fora-do-formato', 'COMPLETED', '"texto solto"', '{"mainGaps": "x"}'),
         ('com-falha', 'FAILED', NULL, NULL),
         ('na-fila', 'PENDING', NULL, NULL),
         ('no-meio', 'PROCESSING', NULL, NULL)
       ) AS s(id, status, strengths, job)`,
    );

    cpSync(path.join(BACKEND, 'prisma'), target, { recursive: true });
    migrate();

    process.env.PROCESS_QUEUE = 'false';
    t = await startApp({}, { keepData: true });
    token = (await t.app.get(SessionService).open('u1')).accessToken;
  });
  afterAll(async () => {
    delete process.env.PROCESS_QUEUE;
    process.env.DATABASE_URL = originalUrl;
    await t?.close();
    await prisma.$disconnect();
    rmSync(folder, { recursive: true, force: true });
  });

  it.each(['pronta', 'fora-do-formato', 'com-falha', 'na-fila', 'no-meio'])(
    'abre a análise "%s"',
    async (id) => {
      const { body } = await open(id).expect(200);
      expect(body).toMatchObject({ id, resume: null, overallScore: 0 });
    },
  );

  it('as sessões antigas acabam, e a conta continua', async () => {
    const where = { userId: 'u1' };
    expect(await t.prisma.refreshToken.count({ where })).toBe(1);
    expect(await t.prisma.user.count({ where: { id: 'u1' } })).toBe(1);
  });

  it('lista todas', async () => {
    const { body } = await t
      .http()
      .get('/analyses')
      .auth(token, { type: 'bearer' })
      .expect(200);
    expect(body).toHaveLength(5);
  });

  it('encerra as que ficaram presas e apaga o PDF antigo ao excluir', async () => {
    await t.app.get(RescueService).run();
    for (const id of ['na-fila', 'no-meio']) {
      expect((await open(id)).body).toMatchObject({
        status: 'FAILED',
        errorMessage: expect.stringContaining('Envie de novo'),
      });
    }
    expect((await open('pronta')).body.status).toBe('COMPLETED');

    await t
      .http()
      .delete('/analyses/pronta')
      .auth(token, { type: 'bearer' })
      .expect(204);
    expect(() => rmSync(path.join(folder, 'antigo.pdf'))).toThrow('ENOENT');
  });
});
