export const LOGGING_MESSAGES = {
  // AIService
  AI_SERVICE_STARTING_ANALYSIS: 'Iniciando análise',
  AI_SERVICE_GENERAL_ANALYSIS: 'Realizando análise geral',
  AI_SERVICE_JSON_PARSED: 'JSON analisado com sucesso',
  AI_SERVICE_SCORE_RECALCULATED:
    'Pontuação recalculada para nível {level}: {score}',
  AI_SERVICE_JOB_ANALYSIS: 'Realizando análise específica para vaga',
  AI_SERVICE_ERROR: 'Erro na análise',
  AI_SERVICE_ERROR_GENERAL: 'Erro na análise geral',
  AI_SERVICE_ERROR_JOB: 'Erro na análise para vaga',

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

  // ScoreCalculationService
  SCORE_CALCULATION:
    'Cálculo de pontuação para nível {level}: Formatação: {fmt}×{fmtw}={fmtr}, Clareza: {clr}×{clrw}={clrr}, Experiência: {exp}×{expw}={expr}, Habilidades: {hab}×{habw}={habr}, Impacto: {imp}×{impw}={impr}, Total: {total}',

  // GeminiService
  GEMINI_INITIALIZED: 'GeminiService inicializado com chave de API',
  GEMINI_CALLING: 'Chamando a API do Gemini',
  GEMINI_ERROR_CALL: 'Falha na chamada da API',
  GEMINI_RESPONSE_PARSED: 'Resposta analisada com sucesso',
  GEMINI_ERROR_PARSE: 'Resposta da IA fora do formato',
} as const;

export type LoggingMessage =
  (typeof LOGGING_MESSAGES)[keyof typeof LOGGING_MESSAGES];

export function formatLogMessage(
  template: string,
  variables?: Record<string, string | number>,
): string {
  if (!variables) return template;

  let result = template;
  Object.entries(variables).forEach(([key, value]) => {
    result = result.replace(new RegExp(`{${key}}`, 'g'), String(value));
  });
  return result;
}
