import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import Redis from 'ioredis';
import { REDIS } from '../redis/redis.module';
import { aiLimits, AiStep } from './ai-limits.config';
import { dayIn, MODEL_ZONE, nextDayStart } from './days';

const WINDOW_MS = 60_000;
const KEEP_SECONDS = 48 * 60 * 60;
const NO_LIMIT = -1;

/**
 * Confere os limites e anota o pedido de uma vez, antes da chamada. Pedido que
 * falha não volta para a conta, porque o Google pode ter contado.
 */
const RESERVE = `
local function full(key, max)
  max = tonumber(max)
  return max >= 0 and tonumber(redis.call('GET', key) or '0') >= max
end
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[3])
local function add(key)
  redis.call('INCR', key)
  redis.call('EXPIRE', key, ARGV[8])
end

if redis.call('EXISTS', KEYS[5]) == 1 then return {'day', 0} end
if full(KEYS[1], ARGV[4]) or full(KEYS[2], ARGV[5]) then return {'day', 0} end
if full(KEYS[3], ARGV[6]) then return {'person', 0} end

redis.call('ZREMRANGEBYSCORE', KEYS[4], '-inf', now - window)
if redis.call('ZCARD', KEYS[4]) >= tonumber(ARGV[7]) then
  local oldest = redis.call('ZRANGE', KEYS[4], 0, 0, 'WITHSCORES')
  return {'minute', tonumber(oldest[2]) + window - now}
end

add(KEYS[1])
add(KEYS[2])
add(KEYS[3])
redis.call('ZADD', KEYS[4], now, ARGV[2])
redis.call('PEXPIRE', KEYS[4], window)
return {'ok', 0}`;

export interface Reservation {
  /** `day`: sem cota até a virada. `person`: a pessoa já usou este modelo hoje. */
  status: 'ok' | 'day' | 'person' | 'minute';
  /** Com `minute`, quanto falta para abrir uma vaga. */
  waitMs: number;
}

/** Cota do site em cada modelo, no dia e no ritmo do Google. */
@Injectable()
export class ModelLimitService {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  async reserve(
    model: string,
    step: AiStep,
    userId: string,
    now = new Date(),
  ): Promise<Reservation> {
    const { models, steps } = aiLimits();
    const limits = models[model];
    const day = dayIn(MODEL_ZONE, now);

    const [status, waitMs] = (await this.redis.eval(
      RESERVE,
      5,
      `cota:modelo:${model}:${day}`,
      `cota:etapa:${step}:${day}`,
      `cota:pessoa-modelo:${userId}:${model}:${day}`,
      `cota:ritmo:${model}`,
      this.exhaustedKey(model, day),
      now.getTime(),
      randomUUID(),
      WINDOW_MS,
      limits.perDay,
      steps[step].callsPerDay ?? NO_LIMIT,
      limits.perPersonPerDay ?? NO_LIMIT,
      limits.perMinute,
      KEEP_SECONDS,
    )) as [Reservation['status'], number];
    return { status, waitMs };
  }

  /** O Google disse que acabou antes da nossa conta. */
  async markExhausted(model: string, now = new Date()): Promise<void> {
    await this.redis.set(
      this.exhaustedKey(model, dayIn(MODEL_ZONE, now)),
      1,
      'EX',
      KEEP_SECONDS,
    );
  }

  /** O modelo demorou ou recusou: os próximos pedidos vão direto ao seguinte. */
  async pause(model: string): Promise<void> {
    await this.redis.set(
      this.pausedKey(model),
      1,
      'PX',
      aiLimits().pauseAfterBusyMs,
    );
  }

  async isPaused(model: string): Promise<boolean> {
    return (await this.redis.exists(this.pausedKey(model))) === 1;
  }

  nextReset(now = new Date()): Date {
    const start = nextDayStart(MODEL_ZONE, now).getTime();
    return new Date(start + aiLimits().quotaMarginMs);
  }

  private pausedKey(model: string): string {
    return `cota:pausa:${model}`;
  }

  private exhaustedKey(model: string, day: string): string {
    return `cota:esgotado:${model}:${day}`;
  }
}
