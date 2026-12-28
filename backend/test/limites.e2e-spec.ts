import { getQueueToken } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { randomUUID } from 'crypto';
import Redis from 'ioredis';
import { AnalysisProcessor } from '../src/analysis/analysis.processor';
import { ModelLimitService } from '../src/limits/model-limit.service';
import { PersonLimitService } from '../src/limits/person-limit.service';
import { REDIS } from '../src/redis/redis.module';
import { AiError } from '../src/shared/errors/ai-error';
import { geminiAnswer } from './gemini-falso';
import {
  Account,
  createAccount,
  sendResume,
  startApp,
  TestApp,
  until,
} from './helpers';
import { buildPdf } from './pdf';

const LITE = 'gemini-3.5-flash-lite';
const LITE_RESERVE = 'gemini-3.1-flash-lite';
const FLASH = 'gemini-3.8-flash';

/** Um currículo diferente para cada número. */
const resume = (number: number) =>
  buildPdf([
    [
      `Atendi ${number} clientes por dia na loja.`,
      ...Array(4).fill('Organizei o estoque e os pedidos da semana.'),
    ],
  ]);

describe('Limites (e2e)', () => {
  const generate = jest.fn();
  let t: TestApp;
  let account: Account;
  let redis: Redis;
  let models: ModelLimitService;

  beforeAll(async () => {
    process.env.AI_LIMITS = JSON.stringify({ retryDelaysMs: [30, 30] });
    t = await startApp({ generate });
    redis = t.app.get(REDIS);
    models = t.app.get(ModelLimitService);
  });
  beforeEach(async () => {
    generate.mockReset().mockResolvedValue(geminiAnswer());
    const used = await redis.keys('cota:*');
    if (used.length) await redis.del(used);
    account = await createAccount(t);
  });
  afterAll(async () => {
    await t.close();
    delete process.env.AI_LIMITS;
  });

  const send = (number: number) => sendResume(t, account, resume(number));
  const usage = async () => {
    const { body } = await t
      .http()
      .get('/usage')
      .auth(account.token, { type: 'bearer' })
      .expect(200);
    return body;
  };
  const row = (id: string) => t.prisma.analysis.findUnique({ where: { id } });
  const waitFor = (id: string, status: string) =>
    until(async () => (await row(id))?.status === status);

  describe('por pessoa', () => {
    it('de 20 envios ao mesmo tempo, aceita 3', async () => {
      const answers = await Promise.all(
        Array.from({ length: 20 }, (_, i) => send(i)),
      );
      const accepted = answers.filter(({ status }) => status === 201);
      const refused = answers.filter(({ status }) => status === 429);

      expect(accepted).toHaveLength(3);
      expect(refused).toHaveLength(17);
      expect(refused[0].body.message).toContain('os 3 currículos de hoje');
      const wait = Number(refused[0].headers['retry-after']);
      expect(wait).toBeGreaterThan(0);
      expect(wait).toBeLessThanOrEqual(24 * 60 * 60);

      expect(await usage()).toMatchObject({ resumesLeft: 0, resumesPerDay: 3 });
      expect(
        await t.prisma.analysis.count({ where: { userId: account.id } }),
      ).toBe(3);
      await Promise.all(
        accepted.map(({ body }) => waitFor(body.id, 'COMPLETED')),
      );
    });

    it('PDF recusado não gasta, e envios iguais gastam um só', async () => {
      await sendResume(t, account, buildPdf([['Só isto']])).expect(422);
      expect((await usage()).resumesLeft).toBe(3);

      const answers = await Promise.all(
        Array.from({ length: 8 }, () => send(1)),
      );
      expect(answers.map(({ status }) => status).sort()).toEqual([
        ...Array(7).fill(200),
        201,
      ]);
      expect((await usage()).resumesLeft).toBe(2);
    });

    it('volta para quem falhou por nossa causa, uma vez só', async () => {
      generate.mockRejectedValue(new AiError('busy'));
      const { body } = await send(1).expect(201);
      await waitFor(body.id, 'FAILED');

      await until(async () => (await usage()).resumesLeft === 3);
      // O primeiro modelo descansa depois da primeira falha.
      expect(generate.mock.calls.map(([{ model }]) => model)).toEqual([
        LITE,
        LITE_RESERVE,
        LITE_RESERVE,
        LITE_RESERVE,
      ]);
    });

    it('texto recusado pela IA só devolve a chamada que não aconteceu', async () => {
      generate.mockRejectedValue(new AiError('blocked'));
      const { body } = await send(1).expect(201);
      await waitFor(body.id, 'FAILED');

      const key = (await redis.keys(`cota:pessoa:${account.id}:*`))[0];
      await until(async () => (await redis.get(key)) === '1');
    });

    it('excluir não devolve', async () => {
      const { body } = await send(1).expect(201);
      await waitFor(body.id, 'COMPLETED');
      await t
        .http()
        .delete(`/analyses/${body.id}`)
        .auth(account.token, { type: 'bearer' })
        .expect(204);
      expect((await usage()).resumesLeft).toBe(2);
    });

    it('recomeça à meia-noite de Brasília', async () => {
      const limits = t.app.get(PersonLimitService);
      const before = new Date('2026-12-28T02:59:59Z');
      const after = new Date('2026-12-28T03:00:00Z');
      for (let i = 0; i < 3; i++) await limits.charge(account.id, before);
      await expect(limits.charge(account.id, before)).rejects.toMatchObject({
        retryAfterSeconds: 1,
      });

      expect(await limits.usage(account.id, before)).toEqual({
        resumesLeft: 0,
        resumesPerDay: 3,
        resetsAt: after,
      });
      await limits.charge(account.id, after);
      expect((await limits.usage(account.id, after)).resumesLeft).toBe(2);
    });

    it('/usage pede login', () => t.http().get('/usage').expect(401));
  });

  describe('por modelo', () => {
    const now = new Date('2026-12-27T20:00:00Z');
    const later = (ms: number) => new Date(now.getTime() + ms);
    const reserveMany = async (count: number, moment = now, model = LITE) => {
      const answers = await Promise.all(
        Array.from({ length: count }, () =>
          models.reserve(model, 'rewrite', randomUUID(), moment),
        ),
      );
      const total = (wanted: string) =>
        answers.filter(({ status }) => status === wanted).length;
      return { answers, total };
    };

    it('30 pedidos ao mesmo tempo respeitam o ritmo do minuto', async () => {
      const { answers, total } = await reserveMany(30);
      expect(total('ok')).toBe(12);
      expect(total('minute')).toBe(18);
      expect(answers.at(-1).waitMs).toBe(60_000);

      expect((await reserveMany(1, later(59_999))).total('minute')).toBe(1);
      expect((await reserveMany(30, later(60_000))).total('ok')).toBe(12);
    });

    it('a cota do dia não passa do limite e recomeça na virada do Pacífico', async () => {
      const spend = async (start: Date) => {
        let accepted = 0;
        for (let i = 0; i < 6; i++) {
          const moment = new Date(start.getTime() + i * 60_000);
          accepted += (await reserveMany(10, moment, FLASH)).total('ok');
        }
        return accepted;
      };
      expect(await spend(now)).toBe(18);

      // 0h no Pacífico são 8h em UTC no inverno de lá.
      const turn = new Date('2026-12-28T08:00:00Z');
      const before = new Date(turn.getTime() - 1);
      expect((await reserveMany(1, before, FLASH)).total('day')).toBe(1);
      expect((await reserveMany(1, turn, FLASH)).total('ok')).toBe(1);
    });

    it('cada pessoa usa o melhor modelo uma vez por dia', async () => {
      const reserve = () => models.reserve(FLASH, 'rewrite', 'mesma', now);
      expect((await reserve()).status).toBe('ok');
      expect((await reserve()).status).toBe('person');
    });

    it('as análises param antes, e as reescritas continuam', async () => {
      const [day] =
        (await reserveMany(1)) && (await redis.keys('cota:etapa:*'));
      await redis.set(day.replace('rewrite', 'analyze'), 200);

      expect(await models.reserve(LITE, 'analyze', 'a', now)).toEqual({
        status: 'day',
        waitMs: 0,
      });
      expect((await reserveMany(1)).total('ok')).toBe(1);
    });

    it('modelo que o Google diz ter acabado só volta na virada', async () => {
      await models.markExhausted(LITE, now);
      expect((await reserveMany(1)).total('day')).toBe(1);
      expect((await reserveMany(1, later(12 * 3_600_000))).total('ok')).toBe(1);
      expect(models.nextReset(now)).toEqual(new Date('2026-12-28T08:05:00Z'));
    });
  });

  describe('sem cota em nenhum modelo', () => {
    const queue = () => t.app.get<Queue>(getQueueToken('analysis'));

    it('espera a virada sem gastar tentativa, e termina quando ela volta', async () => {
      const problem = jest.fn();
      const { worker } = t.app.get(AnalysisProcessor);
      worker.on('failed', problem).on('error', problem);
      generate.mockRejectedValue(new AiError('quota'));
      const { body } = await send(1).expect(201);
      await until(async () => (await row(body.id)).waitingUntil);

      expect(generate.mock.calls.map(([{ model }]) => model)).toEqual([
        LITE,
        LITE_RESERVE,
      ]);
      expect(await row(body.id)).toMatchObject({
        status: 'PENDING',
        errorMessage: null,
        waitingUntil: models.nextReset(),
      });
      const list = await t
        .http()
        .get('/analyses')
        .auth(account.token, { type: 'bearer' });
      expect(list.body[0].waitingUntil).toBe(models.nextReset().toISOString());

      const job = await until(async () => {
        const found = await queue().getJob(`${body.id}-analyze`);
        return (await found?.isDelayed()) && found;
      });
      expect(job.attemptsMade).toBe(0);

      // Acordar antes da hora não chama a IA nem gasta tentativa.
      await job.promote();
      await until(
        async () => (await queue().getJob(job.id)).attemptsStarted === 2,
      );
      await until(async () => (await queue().getJob(job.id)).isDelayed());
      expect(generate).toHaveBeenCalledTimes(2);

      // A cota voltou.
      await redis.del(await redis.keys('cota:esgotado:*'));
      generate.mockReset().mockResolvedValue(geminiAnswer());
      const again = await queue().getJob(job.id);
      expect(again.attemptsMade).toBe(0);
      await again.promote();
      await waitFor(body.id, 'COMPLETED');
      expect(await row(body.id)).toMatchObject({ waitingUntil: null });
      expect((await usage()).resumesLeft).toBe(2);
      worker.off('failed', problem).off('error', problem);
      expect(problem).not.toHaveBeenCalled();
    });

    it('excluir durante a espera tira da fila', async () => {
      await models.markExhausted(LITE);
      await models.markExhausted(LITE_RESERVE);
      const { body } = await send(1).expect(201);
      await until(async () =>
        (await queue().getJob(`${body.id}-analyze`))?.isDelayed(),
      );

      await t
        .http()
        .delete(`/analyses/${body.id}`)
        .auth(account.token, { type: 'bearer' })
        .expect(204);
      expect(await queue().getJob(`${body.id}-analyze`)).toBeUndefined();
      expect(generate).not.toHaveBeenCalled();
    });

    it('desiste depois de 48 horas e devolve o limite', async () => {
      await models.markExhausted(LITE);
      await models.markExhausted(LITE_RESERVE);
      const old = new Date(Date.now() - 48 * 3_600_000);
      await t.app.get(PersonLimitService).charge(account.id, old);
      const { id } = await t.prisma.analysis.create({
        data: {
          userId: account.id,
          fileName: 'antiga.pdf',
          sourceLines: ['Texto'],
          createdAt: old,
        },
      });
      await queue().add(
        'analyze',
        { analysisId: id },
        { jobId: `${id}-analyze`, attempts: 3 },
      );

      await waitFor(id, 'FAILED');
      expect((await row(id)).errorMessage).toContain('Limite de análises');
      const key = (await redis.keys(`cota:pessoa:${account.id}:*`))[0];
      await until(async () => (await redis.get(key)) === '0');
    });
  });

  it('guarda os números de cada chamada, e eles ficam sem dono na exclusão', async () => {
    generate.mockRejectedValueOnce(new AiError('busy'));
    const { body } = await send(1).expect(201);
    await waitFor(body.id, 'COMPLETED');
    const calls = await t.prisma.aiCall.findMany({
      where: { analysisId: body.id },
      orderBy: { createdAt: 'asc' },
    });

    expect(calls).toMatchObject([
      { model: LITE, outcome: 'busy', inputTokens: null },
      {
        model: LITE_RESERVE,
        outcome: 'ok',
        step: 'analyze',
        inputTokens: 100,
        outputTokens: 50,
        thoughtTokens: 10,
      },
    ]);
    await t.prisma.analysis.delete({ where: { id: body.id } });
    const kept = await t.prisma.aiCall.findMany({
      where: { id: { in: calls.map(({ id }) => id) } },
    });
    expect(kept.map(({ analysisId }) => analysisId)).toEqual([null, null]);
  });

  // Fica por último: derruba a conexão que conta os limites.
  it('com o Redis fora, responde 503 logo e não deixa análise para trás', async () => {
    redis.disconnect();
    const start = Date.now();
    const { body } = await send(1).expect(503);

    expect(Date.now() - start).toBeLessThan(5000);
    expect(body.message).toContain('fora do ar');
    expect(
      await t.prisma.analysis.count({ where: { userId: account.id } }),
    ).toBe(0);
  });
});
