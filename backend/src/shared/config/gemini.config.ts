export const GEMINI_CONFIG = {
  DEFAULT_MODEL: 'gemini-3.8-flash',
  // Inclui o que o modelo gasta pensando antes de responder.
  MAX_OUTPUT_TOKENS: 8192,
  MAX_RESUME_CHARS: 30000,
  TIMEOUT_MS: 60000,
  // Espera antes de cada nova tentativa quando o serviço está cheio.
  RETRY_DELAYS_MS: [5000, 20000],
} as const;
