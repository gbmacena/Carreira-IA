export const GEMINI_CONFIG = {
  // Inclui o que o modelo gasta pensando antes de responder.
  MAX_OUTPUT_TOKENS: 8192,
  // O lite responde em 3 a 5 segundos. Quem passa muito disso não volta logo.
  TIMEOUT_MS: 25000,
  LAST_MODEL_TIMEOUT_MS: 30000,
} as const;
