export type AiStep = 'analyze' | 'rewrite';

interface ModelLimits {
  perDay: number;
  perMinute: number;
  /** Para uma pessoa só não gastar o melhor modelo do dia. */
  perPersonPerDay?: number;
  /** Quanto esperar pela resposta. Inclui o que o modelo pensa antes. */
  timeoutMs?: number;
}

export interface AiLimits {
  person: { callsPerDay: number; callsPerResume: number };
  models: Record<string, ModelLimits>;
  /** Modelos na ordem de uso, e quantas chamadas da etapa cabem no dia. */
  steps: Record<AiStep, { models: string[]; callsPerDay?: number }>;
  maxRateWaitMs: number;
  maxRateWaitWithNextMs: number;
  pauseAfterBusyMs: number;
  maxQuotaWaitMs: number;
  quotaMarginMs: number;
  retryDelaysMs: number[];
  rescue: { everyMs: number; stuckAfterMs: number; maxRequeues: number };
}

const MINUTE = 60_000;

/**
 * Os números ficam abaixo do nível gratuito do Gemini, visto em 27-12-2026:
 * 5 por minuto e 20 por dia nos flash, 15 e 500 nos lite. Valem para o projeto
 * inteiro, somando todas as pessoas.
 */
const DEFAULTS: AiLimits = {
  person: { callsPerDay: 6, callsPerResume: 2 },
  models: {
    // Fora da lista padrão: não respondeu nenhuma de 14 chamadas. Volta pelo AI_LIMITS.
    'gemini-3.8-flash': {
      perDay: 18,
      perMinute: 4,
      perPersonPerDay: 1,
      timeoutMs: MINUTE,
    },
    // Medido: 17, 37 e 52 segundos, e uma de quatro passou de 60.
    'gemini-3.6-flash': {
      perDay: 18,
      perMinute: 4,
      perPersonPerDay: 2,
      timeoutMs: MINUTE,
    },
    // Medido: de 1 a 5 segundos.
    'gemini-3.5-flash-lite': {
      perDay: 450,
      perMinute: 12,
      timeoutMs: MINUTE / 2,
    },
    'gemini-3.1-flash-lite': {
      perDay: 450,
      perMinute: 12,
      timeoutMs: MINUTE / 2,
    },
  },
  steps: {
    // Para em menos da metade do lite: sempre sobra para as reescritas.
    analyze: {
      models: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'],
      callsPerDay: 200,
    },
    rewrite: {
      models: ['gemini-3.6-flash', 'gemini-3.5-flash-lite'],
    },
  },
  // Espera por uma vaga no minuto; menos quando há outro modelo para usar.
  maxRateWaitMs: MINUTE,
  maxRateWaitWithNextMs: MINUTE / 6,
  // Modelo que não respondeu descansa, para as próximas pessoas não esperarem.
  // Curto, porque o 3.6 falha às vezes e a reserva escreve pior.
  pauseAfterBusyMs: 2 * MINUTE,
  // Espera pela cota do dia antes de desistir.
  maxQuotaWaitMs: 48 * 60 * MINUTE,
  // Folga depois da virada do dia do Google.
  quotaMarginMs: 5 * MINUTE,
  // Uma tentativa e mais uma por item, com esta espera antes de cada.
  retryDelaysMs: [MINUTE, 5 * MINUTE],
  rescue: {
    everyMs: 5 * MINUTE,
    stuckAfterMs: 10 * MINUTE,
    maxRequeues: 3,
  },
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function merge<T>(base: T, changes: unknown): T {
  if (!isObject(base) || !isObject(changes)) return changes as T;
  const result: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(changes)) {
    result[key] = key in base ? merge(base[key], value) : value;
  }
  return result as T;
}

/**
 * `AI_LIMITS`, em JSON, troca os números que quiser. Lida a cada uso, porque o
 * .env só é carregado depois dos imports.
 */
export function aiLimits(): AiLimits {
  const changes = process.env.AI_LIMITS;
  return changes ? merge(DEFAULTS, JSON.parse(changes)) : DEFAULTS;
}

/** Configuração errada derruba a API ao subir, e não no meio de um envio. */
export function checkAiLimits(): void {
  let limits: AiLimits;
  try {
    limits = aiLimits();
  } catch {
    throw new Error('AI_LIMITS não é um JSON válido');
  }

  for (const [step, { models }] of Object.entries(limits.steps)) {
    const unknown = models.find((model) => !limits.models[model]);
    if (!models.length || unknown) {
      throw new Error(
        `AI_LIMITS: a etapa ${step} usa ${unknown ?? 'nenhum modelo'}, sem limite definido`,
      );
    }
  }
}
