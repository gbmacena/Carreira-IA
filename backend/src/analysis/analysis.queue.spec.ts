import { AnalysisQueue } from './analysis.queue';

describe('AnalysisQueue', () => {
  afterEach(() => jest.useRealTimers());

  it('desiste em 3 segundos se o Redis não responde', async () => {
    jest.useFakeTimers();
    const add = jest.fn(() => new Promise(() => {}));
    const result = new AnalysisQueue({ add } as any)
      .add('analyze', 'a1')
      .catch((error) => error);
    await jest.advanceTimersByTimeAsync(3000);

    expect(await result).toBeInstanceOf(Error);
    // Só o id vai para o Redis.
    expect(add).toHaveBeenCalledWith(
      'analyze',
      { analysisId: 'a1' },
      expect.objectContaining({ jobId: 'a1-analyze', attempts: 3 }),
    );
  });
});
