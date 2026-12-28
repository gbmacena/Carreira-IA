import { AiError, NoQuotaError } from '../../shared/errors/ai-error';
import { AiRunnerService } from './ai-runner.service';

const FIRST = 'gemini-3.5-flash-lite';
const SECOND = 'gemini-3.1-flash-lite';
const reset = new Date('2026-12-28T08:05:00Z');
const answer = (text = 'certo', complete = true) => ({
  complete,
  text,
  inputTokens: 100,
  outputTokens: 50,
  thoughtTokens: 10,
});

describe('AiRunnerService', () => {
  const generate = jest.fn();
  const reserve = jest.fn();
  const markExhausted = jest.fn();
  const pause = jest.fn();
  const isPaused = jest.fn();
  const create = jest.fn();
  const runner = new AiRunnerService(
    { generate } as any,
    { reserve, markExhausted, pause, isPaused, nextReset: () => reset } as any,
    { aiCall: { create } } as any,
  );
  const run = () =>
    runner.run({
      step: 'analyze',
      analysisId: 'a1',
      userId: 'u1',
      promptVersion: 'v1',
      prompt: 'prompt',
      schema: {},
      parse: (text) => {
        if (text === 'errado') throw new AiError('invalid');
        return text;
      },
    });
  const usedModels = () => generate.mock.calls.map(([{ model }]) => model);

  beforeEach(() => {
    jest.resetAllMocks();
    reserve.mockResolvedValue({ status: 'ok', waitMs: 0 });
    create.mockResolvedValue({});
  });
  afterEach(() => jest.useRealTimers());

  it('usa o primeiro modelo e registra só números', async () => {
    generate.mockResolvedValue(answer());

    await expect(run()).resolves.toBe('certo');
    expect(usedModels()).toEqual([FIRST]);
    expect(create.mock.calls).toEqual([
      [
        {
          data: {
            analysisId: 'a1',
            step: 'analyze',
            promptVersion: 'v1',
            model: FIRST,
            outcome: 'ok',
            durationMs: expect.any(Number),
            inputTokens: 100,
            outputTokens: 50,
            thoughtTokens: 10,
          },
        },
      ],
    ]);
  });

  it.each(['busy', 'missing', 'invalid'] as const)(
    'com falha "%s", tenta o próximo modelo',
    async (kind) => {
      generate
        .mockRejectedValueOnce(new AiError(kind))
        .mockResolvedValue(answer());

      await expect(run()).resolves.toBe('certo');
      expect(usedModels()).toEqual([FIRST, SECOND]);
      expect(create.mock.calls.map(([{ data }]) => data.outcome)).toEqual([
        kind,
        'ok',
      ]);
    },
  );

  it('resposta cortada ou fora do formato também troca de modelo', async () => {
    generate
      .mockResolvedValueOnce(answer('certo', false))
      .mockResolvedValueOnce(answer('errado'));

    await expect(run()).rejects.toMatchObject({ kind: 'invalid' });
    expect(usedModels()).toEqual([FIRST, SECOND]);
    // Mesmo sem servir, a resposta gastou tokens.
    expect(create.mock.calls[0][0].data).toMatchObject({
      outcome: 'invalid',
      outputTokens: 50,
    });
  });

  it.each(['auth', 'blocked'] as const)(
    'com falha "%s", para na hora',
    async (kind) => {
      generate.mockRejectedValue(new AiError(kind));
      await expect(run()).rejects.toMatchObject({ kind });
      expect(usedModels()).toEqual([FIRST]);
    },
  );

  it('se o Google diz que a cota acabou, marca o modelo e segue', async () => {
    generate
      .mockRejectedValueOnce(new AiError('quota'))
      .mockResolvedValue(answer());

    await expect(run()).resolves.toBe('certo');
    expect(markExhausted).toHaveBeenCalledWith(FIRST);
  });

  it('sem cota em nenhum, pede para esperar a virada sem chamar a IA', async () => {
    reserve.mockResolvedValue({ status: 'day', waitMs: 0 });

    const error = await run().catch((e) => e);
    expect(error).toBeInstanceOf(NoQuotaError);
    expect(error).toMatchObject({ until: reset, dayIsOver: true });
    expect(generate).not.toHaveBeenCalled();
  });

  it('um sem cota e o outro ocupado é falha para tentar de novo', async () => {
    reserve.mockResolvedValueOnce({ status: 'day', waitMs: 0 });
    generate.mockRejectedValue(new AiError('busy'));
    await expect(run()).rejects.toMatchObject({ kind: 'busy' });
  });

  it('modelo que não respondeu descansa, e o próximo pedido nem o chama', async () => {
    generate
      .mockRejectedValueOnce(new AiError('busy'))
      .mockResolvedValue(answer());
    await run();
    expect(pause.mock.calls).toEqual([[FIRST]]);

    isPaused.mockImplementation(async (model) => model === FIRST);
    generate.mockClear();
    reserve.mockClear();
    await expect(run()).resolves.toBe('certo');
    expect(usedModels()).toEqual([SECOND]);
    // Quem descansa não gasta cota.
    expect(reserve).toHaveBeenCalledTimes(1);
  });

  it('formato errado não é lentidão: o modelo não descansa', async () => {
    generate
      .mockRejectedValueOnce(new AiError('invalid'))
      .mockResolvedValue(answer());
    await run();
    expect(pause).not.toHaveBeenCalled();
  });

  it('o último modelo é chamado mesmo descansando', async () => {
    isPaused.mockResolvedValue(true);
    generate.mockResolvedValue(answer());
    await expect(run()).resolves.toBe('certo');
    expect(usedModels()).toEqual([SECOND]);
  });

  it('um descansando e o outro sem cota: volta em um minuto, não amanhã', async () => {
    isPaused.mockResolvedValue(true);
    reserve.mockResolvedValue({ status: 'day', waitMs: 0 });
    expect(await run().catch((e) => e)).toMatchObject({ dayIsOver: false });
  });

  it('minuto cheio com outro modelo livre: troca sem esperar', async () => {
    reserve.mockResolvedValueOnce({ status: 'minute', waitMs: 20_000 });
    generate.mockResolvedValue(answer());
    await expect(run()).resolves.toBe('certo');
    expect(usedModels()).toEqual([SECOND]);
  });

  it('minuto cheio: espera a vaga no último modelo', async () => {
    jest.useFakeTimers();
    reserve
      .mockResolvedValueOnce({ status: 'day', waitMs: 0 })
      .mockResolvedValueOnce({ status: 'minute', waitMs: 20_000 })
      .mockResolvedValueOnce({ status: 'minute', waitMs: 10_000 });
    generate.mockResolvedValue(answer());

    const result = run();
    await jest.advanceTimersByTimeAsync(29_000);
    expect(generate).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1_000);

    await expect(result).resolves.toBe('certo');
    expect(usedModels()).toEqual([SECOND]);
  });

  it('se o minuto não abre em 60 segundos, volta para a fila', async () => {
    jest.useFakeTimers();
    reserve.mockResolvedValue({ status: 'minute', waitMs: 45_000 });

    const result = run().catch((e) => e);
    await jest.advanceTimersByTimeAsync(120_000);
    expect(await result).toMatchObject({ dayIsOver: false });
    expect(generate).not.toHaveBeenCalled();
  });

  it('não perde o resultado se o registro falhar', async () => {
    generate.mockResolvedValue(answer());
    create.mockRejectedValue(new Error('banco fora'));
    await expect(run()).resolves.toBe('certo');
  });

  it('registra sem a análise quando ela foi excluída no meio', async () => {
    generate.mockResolvedValue(answer());
    create.mockRejectedValueOnce({ code: 'P2003' });

    await run();
    expect(create.mock.calls[1][0].data).not.toHaveProperty('analysisId');
  });

  it('cada modelo tem o seu tempo, e a reescrita começa pelo 3.6', async () => {
    generate
      .mockRejectedValueOnce(new AiError('busy'))
      .mockResolvedValue(answer());
    await runner.run({
      step: 'rewrite',
      analysisId: 'a1',
      userId: 'u1',
      promptVersion: 'v1',
      prompt: 'prompt',
      schema: {},
      parse: (text) => text,
    });
    expect(
      generate.mock.calls.map(([{ model, timeoutMs }]) => [model, timeoutMs]),
    ).toEqual([
      ['gemini-3.6-flash', 60_000],
      ['gemini-3.5-flash-lite', 30_000],
    ]);
  });
});
