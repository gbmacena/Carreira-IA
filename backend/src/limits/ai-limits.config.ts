/** Números da fila e dos limites. `AI_LIMITS`, em JSON, troca os que quiser. */
const DEFAULTS = {
  // Uma tentativa e mais uma por item, com esta espera antes de cada.
  retryDelaysMs: [60_000, 300_000],
  rescue: {
    everyMs: 5 * 60_000,
    stuckAfterMs: 10 * 60_000,
    maxRequeues: 3,
  },
};

export type AiLimits = typeof DEFAULTS;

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

/** Lida a cada uso, porque o .env só é carregado depois dos imports. */
export function aiLimits(): AiLimits {
  const changes = process.env.AI_LIMITS;
  return changes ? merge(DEFAULTS, JSON.parse(changes)) : DEFAULTS;
}
