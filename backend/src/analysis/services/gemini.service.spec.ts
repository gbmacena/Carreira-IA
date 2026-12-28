import { GeminiService } from './gemini.service';

const request = {
  model: 'gemini-3.5-flash-lite',
  prompt: 'texto',
  schema: { type: 'object' },
  timeoutMs: 1234,
};
const apiError = (status: number, code: string) =>
  Object.assign(new Error('detalhe interno'), {
    status,
    error: { error: { code } },
  });

describe('GeminiService', () => {
  const create = jest.fn();
  let service: GeminiService;

  beforeEach(() => {
    process.env.GEMINI_API_KEY = 'teste';
    service = new GeminiService();
    (service as any).ai = { interactions: { create } };
    create.mockReset();
  });

  it('faz um pedido só, sem guardar o texto no Google', async () => {
    create.mockResolvedValue({
      status: 'completed',
      output_text: '{}',
      usage: {
        total_input_tokens: 10,
        total_output_tokens: 20,
        total_thought_tokens: 5,
      },
    });

    await expect(service.generate(request)).resolves.toEqual({
      complete: true,
      text: '{}',
      inputTokens: 10,
      outputTokens: 20,
      thoughtTokens: 5,
    });
    expect(create).toHaveBeenCalledTimes(1);
    const [body, options] = create.mock.calls[0];
    expect(body).toMatchObject({ model: request.model, store: false });
    expect(options).toEqual({ timeout_ms: 1234, maxRetries: 0 });
  });

  it('avisa quando a resposta foi cortada', async () => {
    create.mockResolvedValue({ status: 'incomplete' });
    await expect(service.generate(request)).resolves.toMatchObject({
      complete: false,
      inputTokens: null,
    });
  });

  it.each([
    [apiError(503, 'service_unavailable'), 'busy', 'Erro de conexão'],
    [apiError(429, 'rate_limit_exceeded'), 'busy', 'Erro de conexão'],
    [
      Object.assign(
        new Error(
          'Rate limit exceeded for model gemini-3.8-flash (limit: 20 requests per day on Free Tier).',
        ),
        { status: 429 },
      ),
      'quota',
      'Limite de análises',
    ],
    [apiError(429, 'quota_exceeded'), 'quota', 'Limite de análises'],
    [apiError(404, 'not_found'), 'missing', 'Erro de conexão'],
    [apiError(401, 'authentication'), 'auth', 'Erro de autenticação'],
    [apiError(400, 'safety'), 'blocked', 'filtro de segurança'],
    [apiError(400, 'invalid_argument'), 'invalid', 'Falha ao processar'],
    [new Error('Request timed out'), 'busy', 'Erro de conexão'],
  ])('explica a falha sem detalhe interno: %s', async (error, kind, text) => {
    create.mockRejectedValue(error);

    const failure = await service.generate(request).catch((e) => e);
    expect(failure.kind).toBe(kind);
    expect(failure.message).toContain(text);
  });
});
