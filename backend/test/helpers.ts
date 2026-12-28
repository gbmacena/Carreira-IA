import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'crypto';
import Redis from 'ioredis';
import * as request from 'supertest';
import { GeminiService } from '../src/analysis/services/gemini.service';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { configureApp } from '../src/setup';
import { AppLogger } from '../src/shared/utils/log-context.util';

/** Os testes gravam e apagam: só rodam em banco feito para isso. */
export function requireTestDatabase() {
  const name = new URL(process.env.DATABASE_URL).pathname.slice(1);
  if (!/(_test|_e2e)/.test(name)) {
    throw new Error(
      `Banco "${name}" recusado: use um com _test ou _e2e no nome.`,
    );
  }
}

/** Começa do zero, sem mexer em chave que não seja da fila ou dos limites. */
async function clean() {
  const prisma = new PrismaClient();
  await prisma.user.deleteMany();
  await prisma.aiCall.deleteMany();
  await prisma.$disconnect();

  const redis = new Redis(process.env.REDIS_URL);
  for (const pattern of ['bull:analysis:*', 'cota:*']) {
    const keys = await redis.keys(pattern);
    if (keys.length) await redis.del(keys);
  }
  await redis.quit();
}

export interface TestApp {
  app: NestExpressApplication;
  prisma: PrismaService;
  http: () => request.Agent;
  close: () => Promise<void>;
}

/** A aplicação inteira, com banco e Redis de verdade. Só o Gemini é simulado. */
export async function startApp(
  gemini: object = {},
  { keepData = false, logger }: { keepData?: boolean; logger?: AppLogger } = {},
): Promise<TestApp> {
  requireTestDatabase();
  if (!keepData) await clean();

  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(GeminiService)
    .useValue(gemini)
    .compile();
  const app = module.createNestApplication<NestExpressApplication>();
  if (logger) app.useLogger(logger);
  configureApp(app);
  await app.listen(0, '127.0.0.1');

  return {
    app,
    prisma: app.get(PrismaService),
    http: () => request.agent(app.getHttpServer()),
    close: () => app.close(),
  };
}

export interface Account {
  id: string;
  token: string;
}

/** Direto no serviço, porque a rota de cadastro tem limite por minuto. */
export async function createAccount(
  t: TestApp,
): Promise<Account & { email: string; password: string }> {
  const email = `${randomUUID()}@teste.local`;
  const password = 'senha-de-teste';
  const { user, accessToken } = await t.app
    .get(AuthService)
    .register({ name: 'Pessoa de Teste', email, password });

  return { id: user.id, token: accessToken, email, password };
}

export function sendResume(
  t: TestApp,
  account: Account,
  file: Buffer,
  fields: Record<string, string> = {},
) {
  return t
    .http()
    .post('/analyses')
    .auth(account.token, { type: 'bearer' })
    .field(fields)
    .attach('file', file, {
      filename: 'curriculo.pdf',
      contentType: 'application/pdf',
    });
}

/** Espera até a condição devolver algo verdadeiro. */
export async function until<T>(condition: () => Promise<T>): Promise<T> {
  for (let i = 0; i < 150; i++) {
    const result = await condition();
    if (result) return result;
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
  throw new Error('A condição esperada não chegou a tempo');
}
