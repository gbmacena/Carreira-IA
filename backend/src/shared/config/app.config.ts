export const APP_CONFIG = {
  MAX_FILE_SIZE: 5 * 1024 * 1024,
  // Mesmo limite de frontend/hooks/useFileUpload.ts.
  MAX_JOB_DESCRIPTION_LENGTH: 10000,
  ALLOWED_MIME_TYPES: ['application/pdf'],

  JWT_ACCESS_EXPIRATION: '15m',
  JWT_REFRESH_EXPIRATION_MS: 7 * 24 * 60 * 60 * 1000,
  // Tempo em que o token já trocado ainda vale, para duas abas ao mesmo tempo.
  REFRESH_REUSE_TOLERANCE_MS: 30_000,

  API_TIMEOUT: 30000,

  LOG_LEVELS: {
    ERROR: 'error',
    WARN: 'warn',
    INFO: 'info',
    DEBUG: 'debug',
  },
} as const;
