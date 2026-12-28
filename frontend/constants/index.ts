export const API_CONFIG = {
  POLLING_INTERVAL: 3000,
  /** Com a cota da IA esgotada, a espera é de horas. */
  QUOTA_POLLING_INTERVAL: 30000,
  UX_DELAY: 500,
} as const;

export const ANALYSIS_STATUS = {
  PENDING: "PENDING",
  PROCESSING: "PROCESSING",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
} as const;

export const CANDIDATE_LEVELS = [
  { value: "ESTAGIO", label: "Estágio" },
  { value: "JUNIOR", label: "Júnior" },
  { value: "PLENO", label: "Pleno" },
  { value: "SENIOR", label: "Sênior" },
] as const;

export const STATUS_LABELS = {
  PENDING: "Na fila",
  PROCESSING: "Em leitura",
  COMPLETED: "Concluída",
  FAILED: "Não deu certo",
} as const;

/** Situação do currículo novo, na lista de análises. */
export const RESUME_LABELS = {
  QUESTIONS: "Falta gerar o currículo novo",
  QUEUED: "Reescrevendo os trechos...",
  PROCESSING: "Reescrevendo os trechos...",
  READY: "Currículo novo pronto",
  FAILED: "A reescrita não terminou",
} as const;
