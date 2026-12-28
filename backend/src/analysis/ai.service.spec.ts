import { analysisAnswer } from '../../test/gemini-falso';
import { AIService } from './ai.service';
import { PromptBuilderService } from './services/prompt-builder.service';
import { ScoreCalculationService } from './services/score-calculation.service';

const resume = {
  analysisId: 'a1',
  userId: 'u1',
  resumeText: 'Texto do currículo',
};

describe('AIService', () => {
  /** Faz o papel do runner: entrega o texto da IA a quem confere. */
  const run = jest.fn();
  const service = new AIService(
    { run } as any,
    new PromptBuilderService(),
    new ScoreCalculationService(),
  );
  const answer = (value: unknown) =>
    run.mockImplementation(async ({ parse }) =>
      parse(typeof value === 'string' ? value : JSON.stringify(value)),
    );

  beforeEach(() => run.mockReset());

  it('calcula a nota geral com os pesos do nível', async () => {
    answer(analysisAnswer());
    const pleno = await service.analyzeResume(resume);
    const estagio = await service.analyzeResume({
      ...resume,
      candidateLevel: 'ESTAGIO',
    });

    expect(pleno.overallScore).toBe(60.2);
    expect(estagio.overallScore).toBe(65);
  });

  it('aceita nota zero e nível Estágio', async () => {
    const scores = {
      formatacao: 0,
      clareza: 0,
      experiencia: 0,
      habilidades: 0,
      impacto: 0,
    };
    answer({
      ...analysisAnswer(),
      scores,
      atsScore: 0,
      generalSummary: { estimatedLevel: 'ESTAGIO', overallOverview: 'x' },
    });

    await expect(service.analyzeResume(resume)).resolves.toMatchObject({
      overallScore: 0,
      atsScore: 0,
    });
  });

  it('com vaga, manda a vaga e pede a comparação', async () => {
    answer(analysisAnswer(true));
    await service.analyzeResume({ ...resume, jobDescription: 'Vaga Kafka' });

    const [{ prompt, schema, step }] = run.mock.calls[0];
    expect(step).toBe('analyze');
    expect(prompt).toContain('Vaga Kafka');
    expect(prompt).toContain('Texto do currículo');
    expect(schema.required).toContain('jobMatch');
  });

  it.each([
    ['texto que não é JSON', 'desculpe, não posso'],
    ['texto no lugar de lista', { ...analysisAnswer(), strengths: 'texto' }],
    ['lista com objeto', { ...analysisAnswer(), suggestions: [{ a: 1 }] }],
    ['sem notas', { ...analysisAnswer(), scores: undefined }],
    [
      'nota acima de 100',
      {
        ...analysisAnswer(),
        scores: { ...analysisAnswer().scores, impacto: 500 },
      },
    ],
    [
      'nível desconhecido',
      { ...analysisAnswer(), generalSummary: { estimatedLevel: 'MESTRE' } },
    ],
  ])('recusa resposta: %s', async (_, value) => {
    answer(value);
    await expect(service.analyzeResume(resume)).rejects.toMatchObject({
      kind: 'invalid',
    });
  });

  it('recusa análise de vaga sem a comparação', async () => {
    answer(analysisAnswer());
    await expect(
      service.analyzeResume({ ...resume, jobDescription: 'Vaga' }),
    ).rejects.toMatchObject({ kind: 'invalid' });
  });
});
