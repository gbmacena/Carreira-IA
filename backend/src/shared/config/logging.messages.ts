export const LOGGING_MESSAGES = {
  // AuthService
  AUTH_REGISTRATION_SUCCESS: 'Registro concluído com sucesso',
  AUTH_ERROR_REGISTRATION: 'Erro no registro',
  AUTH_LOGIN_SUCCESS: 'Login bem-sucedido',
  AUTH_ERROR_LOGIN: 'Erro no login',
} as const;

export type LoggingMessage =
  (typeof LOGGING_MESSAGES)[keyof typeof LOGGING_MESSAGES];
