import { GeminiService } from './gemini.service';

const valid = () => ({
  scores: {
    formatacao: 70,
    clareza: 80,
    experiencia: 0,
    habilidades: 60,
    impacto: 100,
  },
  atsScore: 65,
  generalSummary: { estimatedLevel: 'ESTAGIO', overallOverview: 'Resumo' },
  strengths: ['a'],
  weaknesses: ['b'],
  suggestions: ['c'],
  sectionFeedback: {
    resumoProfissional: 'a',
    experiencias: 'b',
    habilidades: 'c',
    organizacaoGeral: 'd',
  },
});

const completed = (content: unknown) => ({
  status: 'completed',
  output_text: typeof content === 'string' ? content : JSON.stringify(content),
});
const apiError = (status: number, code: string) =>
  Object.assign(new Error('detalhe interno'), {
    status,
    error: { error: { code } },
  });

describe('GeminiService', () => {
  let service: GeminiService;
  let create: jest.Mock;

  beforeEach(() => {
    process.env.GEMINI_API_KEY = 'teste';
    service = new GeminiService();
    create = jest.fn();
    (service as any).ai = { interactions: { create } };
    // Sem esperar de verdade entre as tentativas.
    jest.spyOn(global, 'setTimeout').mockImplementation((run: any) => run());
  });

  afterEach(() => jest.restoreAllMocks());

  it('aceita uma resposta completa, com nível Estágio', async () => {
    create.mockResolvedValue(completed(valid()));

    await expect(service.analyze('texto')).resolves.toEqual(valid());
    expect(create.mock.calls[0][0]).toMatchObject({
      model: 'gemini-3.8-flash',
      store: false,
    });
  });

  it.each([
    ['texto no lugar de lista', { strengths: 'texto' }],
    ['lista com objeto', { suggestions: [{ a: 1 }] }],
    ['sem notas', { scores: undefined }],
    ['nota acima de 100', { scores: { ...valid().scores, impacto: 500 } }],
    ['nível desconhecido', { generalSummary: { estimatedLevel: 'MESTRE' } }],
  ])('recusa resposta com %s', async (_, change) => {
    create.mockResolvedValue(completed({ ...valid(), ...change }));

    await expect(service.analyze('texto')).rejects.toThrow(
      'Falha ao processar análise com IA',
    );
  });

  it('recusa resposta cortada e análise de vaga sem jobMatch', async () => {
    create.mockResolvedValueOnce({ status: 'incomplete' });
    await expect(service.analyze('texto')).rejects.toThrow('Falha');

    create.mockResolvedValueOnce(completed(valid()));
    await expect(service.analyze('texto', true)).rejects.toThrow('Falha');
  });

  it('tenta de novo no modelo reserva quando o principal está cheio', async () => {
    create
      .mockRejectedValueOnce(apiError(503, 'service_unavailable'))
      .mockRejectedValueOnce(apiError(429, 'rate_limit_exceeded'))
      .mockResolvedValue(completed(valid()));

    await expect(service.analyze('texto')).resolves.toEqual(valid());
    expect(create.mock.calls.map(([body]) => body.model)).toEqual([
      'gemini-3.8-flash',
      'gemini-3.5-flash-lite',
      'gemini-3.5-flash-lite',
    ]);
  });

  it.each([
    [apiError(503, 'service_unavailable'), 3, 'Erro de conexão'],
    [apiError(429, 'quota_exceeded'), 2, 'Limite de análises'],
    [apiError(401, 'authentication'), 1, 'Erro de autenticação'],
    [apiError(400, 'safety'), 1, 'filtro de segurança'],
    [new Error('Request timed out'), 2, 'Erro de conexão'],
  ])('explica a falha sem detalhe interno: %s', async (error, calls, text) => {
    create.mockRejectedValue(error);

    await expect(service.analyze('texto')).rejects.toThrow(text);
    expect(create).toHaveBeenCalledTimes(calls);
  });
});
