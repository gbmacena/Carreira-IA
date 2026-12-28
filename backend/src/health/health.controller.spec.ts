import { ServiceUnavailableException } from '@nestjs/common';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  const build = (database: () => any, redis: () => any) =>
    new HealthController(
      { $queryRaw: database } as any,
      { ping: redis } as any,
    );
  const works = async () => 'ok';
  const fails = async () => {
    throw new Error('caiu');
  };

  afterEach(() => jest.useRealTimers());

  it('responde ok quando banco e Redis respondem', async () => {
    await expect(build(works, works).health()).resolves.toMatchObject({
      status: 'ok',
      service: 'Resume Analysis API',
      checks: { database: 'ok', redis: 'ok' },
    });
  });

  it.each([
    ['o banco', fails, works, { database: 'down', redis: 'ok' }],
    ['o Redis', works, fails, { database: 'ok', redis: 'down' }],
  ])('responde 503 quando %s cai', async (_, database, redis, checks) => {
    const error = await build(database, redis)
      .health()
      .catch((e) => e);

    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect(error.getResponse()).toMatchObject({ status: 'error', checks });
  });

  it('não fica esperando para sempre um serviço que não responde', async () => {
    jest.useFakeTimers();
    const answer = build(works, () => new Promise(() => {}))
      .health()
      .catch((e) => e);
    await jest.advanceTimersByTimeAsync(3000);

    expect((await answer).getResponse().checks.redis).toBe('down');
  });
});
