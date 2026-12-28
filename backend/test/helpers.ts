import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import * as request from 'supertest';
import { GeminiService } from '../src/analysis/services/gemini.service';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { configureApp } from '../src/setup';

/** Os testes gravam e apagam: só rodam em banco feito para isso. */
function requireTestDatabase() {
  const name = new URL(process.env.DATABASE_URL).pathname.slice(1);
  if (!/(_test|_e2e)/.test(name)) {
    throw new Error(
      `Banco "${name}" recusado: use um com _test ou _e2e no nome.`,
    );
  }
}

export interface TestApp {
  app: NestExpressApplication;
  prisma: PrismaService;
  http: () => request.Agent;
  close: () => Promise<void>;
}

/** A aplicação inteira, com banco e Redis de verdade. Só o Gemini é simulado. */
export async function startApp(gemini: object = {}): Promise<TestApp> {
  requireTestDatabase();

  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(GeminiService)
    .useValue(gemini)
    .compile();
  const app = module.createNestApplication<NestExpressApplication>();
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
  refreshToken: string;
}

/** Cria uma conta pela própria API. */
export async function createAccount(
  t: TestApp,
  email = `${randomUUID()}@teste.local`,
): Promise<Account & { email: string; password: string }> {
  const password = 'senha-de-teste';
  const { body } = await t
    .http()
    .post('/auth/register')
    .send({ name: 'Pessoa de Teste', email, password })
    .expect(201);

  return {
    id: body.user.id,
    token: body.accessToken,
    refreshToken: body.refreshToken,
    email,
    password,
  };
}
