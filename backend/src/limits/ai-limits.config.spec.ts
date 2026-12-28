import { aiLimits, checkAiLimits } from './ai-limits.config';

describe('AI_LIMITS', () => {
  afterEach(() => delete process.env.AI_LIMITS);

  it('troca só o que foi informado', () => {
    process.env.AI_LIMITS = JSON.stringify({
      person: { callsPerDay: 20 },
      steps: { analyze: { models: ['gemini-3.6-flash'] } },
    });
    checkAiLimits();

    const { person, steps } = aiLimits();
    expect(person).toEqual({ callsPerDay: 20, callsPerResume: 2 });
    expect(steps.analyze).toEqual({
      models: ['gemini-3.6-flash'],
      callsPerDay: 200,
    });
    expect(steps.rewrite.models[0]).toBe('gemini-3.6-flash');
  });

  it.each([
    ['texto que não é JSON', '{perDay', 'JSON válido'],
    [
      'modelo sem limite definido',
      '{"steps":{"analyze":{"models":["gemini-x"]}}}',
      'gemini-x',
    ],
  ])('recusa %s ao subir', (_, value, message) => {
    process.env.AI_LIMITS = value;
    expect(checkAiLimits).toThrow(message);
  });

  it('com os números iniciais, sobra lite para todas as segundas chamadas', () => {
    const { steps, models } = aiLimits();
    const last = steps.rewrite.models[steps.rewrite.models.length - 1];
    expect(models[last].perDay).toBeGreaterThan(2 * steps.analyze.callsPerDay);
  });
});
