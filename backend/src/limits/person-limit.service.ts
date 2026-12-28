import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import Redis from 'ioredis';
import { REDIS } from '../redis/redis.module';
import { VALIDATION_ERRORS } from '../shared/config/constants.config';
import { LimitReachedException } from '../shared/errors/limit-reached';
import { Logger } from '../shared/utils/logger.util';
import { withTimeout } from '../shared/utils/with-timeout.util';
import { aiLimits } from './ai-limits.config';
import { dayIn, nextDayStart, PERSON_ZONE } from './days';
import { UsageResponse } from './usage.response';

const REDIS_TIMEOUT_MS = 3000;
const KEEP_SECONDS = 48 * 60 * 60;

// Confere e soma de uma vez: envios ao mesmo tempo não passam do limite.
const CHARGE = `
local used = tonumber(redis.call('GET', KEYS[1]) or '0')
if used + tonumber(ARGV[1]) > tonumber(ARGV[2]) then return 0 end
redis.call('INCRBY', KEYS[1], ARGV[1])
redis.call('EXPIRE', KEYS[1], ARGV[3])
return 1`;

const REFUND = `
local used = tonumber(redis.call('GET', KEYS[1]) or '0')
local back = math.min(used, tonumber(ARGV[1]))
if back > 0 then redis.call('DECRBY', KEYS[1], back) end
return back`;

/** Limite diário de cada pessoa, no dia de Brasília. */
@Injectable()
export class PersonLimitService {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  /**
   * Cobra no envio as duas chamadas de um currículo: quem começou consegue
   * terminar, mesmo que responda às perguntas dias depois.
   */
  async charge(userId: string, now: Date): Promise<void> {
    const { callsPerDay, callsPerResume } = aiLimits().person;
    const accepted = await this.ask(
      this.redis.eval(
        CHARGE,
        1,
        this.key(userId, now),
        callsPerResume,
        callsPerDay,
        KEEP_SECONDS,
      ),
    );
    if (accepted) return;

    const seconds = (nextDayStart(PERSON_ZONE, now).getTime() - +now) / 1000;
    throw new LimitReachedException(
      `Você já usou os ${this.resumesPerDay()} currículos de hoje. Pode enviar de novo depois da meia-noite, no horário de Brasília.`,
      Math.ceil(seconds),
    );
  }

  /** Devolve ao dia em que foi cobrado. Quem falhou fomos nós, então não trava. */
  async refund(userId: string, chargedAt: Date, calls: number): Promise<void> {
    try {
      await this.ask(
        this.redis.eval(REFUND, 1, this.key(userId, chargedAt), calls),
      );
    } catch (error) {
      Logger.error('PersonLimitService', 'Limite não devolvido', error);
    }
  }

  async usage(userId: string, now = new Date()): Promise<UsageResponse> {
    const { callsPerDay, callsPerResume } = aiLimits().person;
    const used = Number(await this.ask(this.redis.get(this.key(userId, now))));
    return {
      resumesLeft: Math.max(
        0,
        Math.floor((callsPerDay - used) / callsPerResume),
      ),
      resumesPerDay: this.resumesPerDay(),
      resetsAt: nextDayStart(PERSON_ZONE, now),
    };
  }

  private resumesPerDay(): number {
    const { callsPerDay, callsPerResume } = aiLimits().person;
    return Math.floor(callsPerDay / callsPerResume);
  }

  private key(userId: string, moment: Date): string {
    return `cota:pessoa:${userId}:${dayIn(PERSON_ZONE, moment)}`;
  }

  /** Sem o Redis não há como contar: recusa logo, em vez de liberar tudo. */
  private async ask<T>(answer: Promise<T>): Promise<T> {
    try {
      return await withTimeout(answer, REDIS_TIMEOUT_MS);
    } catch (error) {
      Logger.error('PersonLimitService', 'Redis não respondeu', error);
      throw new ServiceUnavailableException(
        VALIDATION_ERRORS.SERVICE_UNAVAILABLE,
      );
    }
  }
}
