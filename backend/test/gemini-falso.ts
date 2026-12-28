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

/** O que o GeminiService devolve. */
export const geminiAnswer = (content: unknown = analysisAnswer()) => ({
  complete: true,
  text: JSON.stringify(content),
  inputTokens: 100,
  outputTokens: 50,
  thoughtTokens: 10,
});
