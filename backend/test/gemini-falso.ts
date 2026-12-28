/** Resposta válida de análise, no formato pedido ao Gemini. */
export const analysisAnswer = (withJob = false) => ({
  scores: {
    formatacao: 70,
    clareza: 80,
    experiencia: 60,
    habilidades: 60,
    impacto: 50,
  },
  atsScore: 65,
  generalSummary: { estimatedLevel: 'PLENO', overallOverview: 'Resumo' },
  strengths: ['a'],
  weaknesses: ['b'],
  suggestions: ['c'],
  sectionFeedback: {
    resumoProfissional: 'a',
    experiencias: 'b',
    habilidades: 'c',
    organizacaoGeral: 'd',
  },
  ...(withJob && {
    jobMatch: {
      adherencePercentage: 60,
      mainGaps: [],
      missingKeywords: ['Kafka'],
      suggestions: [],
    },
  }),
});

/** Serve para qualquer currículo: cada linha é um item, e a que não existe cai. */
const anyStructure = {
  nameLine: 1,
  titleLine: 2,
  sections: [
    {
      type: 'EXPERIENCE',
      titleLine: null,
      entries: [
        {
          head: [],
          org: null,
          role: null,
          period: null,
          items: Array.from({ length: 200 }, (_, i) => [i + 1, i + 1]),
        },
      ],
    },
  ],
  weakLines: [],
};

/** Resposta inteira da primeira chamada. */
export const readingAnswer = (
  analysis: unknown = analysisAnswer(),
  structure: unknown = anyStructure,
  questions: unknown = [],
) => ({ analysis, structure, questions });

/** O que o GeminiService devolve. */
export const rawAnswer = (content: unknown) => ({
  complete: true,
  text: JSON.stringify(content),
  inputTokens: 100,
  outputTokens: 50,
  thoughtTokens: 10,
});

export const geminiAnswer = (...content: Parameters<typeof readingAnswer>) =>
  rawAnswer(readingAnswer(...content));
