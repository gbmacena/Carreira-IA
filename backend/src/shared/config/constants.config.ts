export const ANALYSIS_STATUS = {
  PENDING: 'PENDING',
  PROCESSING: 'PROCESSING',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
} as const;

export type AnalysisStatus =
  (typeof ANALYSIS_STATUS)[keyof typeof ANALYSIS_STATUS];

export const VALIDATION_ERRORS = {
  FILE_NOT_PROVIDED: 'Arquivo não fornecido',
  ONLY_PDF_ALLOWED: 'Apenas arquivos PDF são permitidos',
  NOT_A_REAL_PDF:
    'Este arquivo tem nome de PDF, mas não é um PDF. Exporte o currículo em PDF e envie de novo.',
  INVALID_CHARACTER:
    'O texto tem um caractere inválido. Apague e digite de novo.',
  INVALID_LEVEL: 'Nível inválido. Escolha Estágio, Júnior, Pleno ou Sênior.',
  JOB_TOO_LONG:
    'A descrição da vaga passa de 10.000 caracteres. Deixe só os requisitos e as atividades.',
  FILE_TOO_LARGE: 'Este PDF passa de 5 MB. Envie uma versão menor.',
  API_KEY_NOT_CONFIGURED: 'GEMINI_API_KEY não está configurada',
  SUBMISSION_CONFLICT:
    'Este currículo mudou de situação durante o envio. Envie de novo.',
  ANALYSIS_FAILED: 'Erro ao processar análise. Tente novamente.',
  ANALYSIS_INTERRUPTED: 'A leitura foi interrompida. Envie de novo.',
  ANALYSIS_NOT_FOUND: 'Análise não encontrada',
  REWRITE_FAILED: 'A reescrita não terminou.',
  REWRITE_INTERRUPTED: 'A reescrita foi interrompida. Tente de novo.',
  REWRITE_ALREADY_SENT: 'As respostas deste currículo já foram enviadas.',
  REWRITE_TOO_MANY:
    'A reescrita deste currículo falhou muitas vezes. Baixe com as frases originais ou envie de novo amanhã.',
  RESUME_NOT_FOUND: 'Currículo não encontrado',
  RESUME_NOT_READY: 'Seu currículo ainda não está pronto.',
  ITEM_NOT_FOUND: 'Trecho não encontrado',
  ITEM_WITHOUT_SUGGESTION: 'Este trecho não tem sugestão para aceitar.',
  QUESTION_FROM_ANOTHER_RESUME: 'Uma das respostas é de outro currículo.',
  EMAIL_IN_USE: 'Email já está em uso',
  REGISTRATION_FAILED: 'Falha no registro do usuário',
  INVALID_CREDENTIALS: 'Email ou senha incorretos',
  INVALID_TOKEN: 'Token inválido ou expirado',
  SERVICE_UNAVAILABLE:
    'O serviço está fora do ar agora. Tente de novo em alguns minutos.',
  AI_INVALID_RESPONSE: 'Falha ao processar análise com IA',
  AI_BLOCKED: 'O filtro de segurança da IA recusou o texto',
  AI_LIMIT_REACHED: 'Limite de análises atingido. Tente novamente mais tarde.',
  AI_AUTH_FAILED: 'Erro de autenticação com serviço de IA',
  AI_UNAVAILABLE:
    'Erro de conexão com serviço de IA. Tente novamente em alguns minutos.',
} as const;
