export const LOGGING_MESSAGES = {
  // AuthService
  AUTH_STARTING_REGISTRATION: 'Iniciando registro',
  AUTH_REGISTRATION_SUCCESS: 'Registro concluído com sucesso',
  AUTH_ERROR_REGISTRATION: 'Erro no registro',
  AUTH_LOGIN_ATTEMPT: 'Tentativa de login',
  AUTH_LOGIN_SUCCESS: 'Login bem-sucedido',
  AUTH_ERROR_LOGIN: 'Erro no login',
  AUTH_TOKEN_REFRESHED: 'Token atualizado com sucesso',
  AUTH_ERROR_REFRESH: 'Erro ao atualizar token',
  AUTH_LOGOUT_SUCCESS: 'Usuário desconectado com sucesso',
  AUTH_ERROR_LOGOUT: 'Erro ao desconectar',
} as const;

export type LoggingMessage =
  (typeof LOGGING_MESSAGES)[keyof typeof LOGGING_MESSAGES];
