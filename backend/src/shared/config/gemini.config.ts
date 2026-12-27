export const GEMINI_CONFIG = {
  DEFAULT_MODEL: 'gemini-3.8-flash',
  // Entra quando o principal está cheio, lento ou sem cota.
  FALLBACK_MODEL: 'gemini-3.5-flash-lite',
  // Inclui o que o modelo gasta pensando antes de responder.
  MAX_OUTPUT_TOKENS: 8192,
  MAX_RESUME_CHARS: 30000,
  // O principal desiste antes, para sobrar tempo para o reserva.
  TIMEOUT_MS: 30000,
  FALLBACK_TIMEOUT_MS: 60000,
  // Espera antes de cada nova tentativa, já no modelo reserva.
  RETRY_DELAYS_MS: [0, 10000],
} as const;
