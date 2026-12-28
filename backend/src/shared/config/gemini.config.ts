export const GEMINI_CONFIG = {
  // Inclui o que o modelo gasta pensando antes de responder.
  MAX_OUTPUT_TOKENS: 8192,
  // Para modelo posto no AI_LIMITS sem dizer o tempo.
  DEFAULT_TIMEOUT_MS: 30_000,
} as const;
