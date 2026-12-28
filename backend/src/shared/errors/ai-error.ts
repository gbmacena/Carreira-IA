import { VALIDATION_ERRORS } from '../config/constants.config';

export type AiErrorKind =
  | 'busy'
  | 'quota'
  | 'missing'
  | 'invalid'
  | 'blocked'
  | 'auth';

const MESSAGES: Record<AiErrorKind, string> = {
  busy: VALIDATION_ERRORS.AI_UNAVAILABLE,
  quota: VALIDATION_ERRORS.AI_LIMIT_REACHED,
  missing: VALIDATION_ERRORS.AI_UNAVAILABLE,
  invalid: VALIDATION_ERRORS.AI_INVALID_RESPONSE,
  blocked: VALIDATION_ERRORS.AI_BLOCKED,
  auth: VALIDATION_ERRORS.AI_AUTH_FAILED,
};

/** Falha da IA com mensagem que pode aparecer na tela. */
export class AiError extends Error {
  constructor(readonly kind: AiErrorKind) {
    super(MESSAGES[kind]);
  }

  /** Tentar de novo, ou em outro modelo, daria no mesmo. */
  get permanent(): boolean {
    return this.kind === 'blocked' || this.kind === 'auth';
  }
}

/** Nenhum modelo pode ser chamado agora. Não é falha: é esperar até `until`. */
export class NoQuotaError extends Error {
  constructor(
    readonly until: Date,
    /** True quando a cota do dia acabou; false quando só o minuto encheu. */
    readonly dayIsOver: boolean,
  ) {
    super(VALIDATION_ERRORS.AI_LIMIT_REACHED);
  }
}
