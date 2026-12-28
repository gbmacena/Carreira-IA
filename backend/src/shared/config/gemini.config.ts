export const GEMINI_CONFIG = {
  // Inclui o que o modelo gasta pensando antes de responder.
  MAX_OUTPUT_TOKENS: 8192,
  // Desiste antes quando ainda há outro modelo para tentar.
  TIMEOUT_MS: 30000,
  LAST_MODEL_TIMEOUT_MS: 60000,
} as const;
