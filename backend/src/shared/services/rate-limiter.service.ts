import { Injectable } from '@nestjs/common';
import { LimitReachedException } from '../errors/limit-reached';

interface RateLimitRecord {
  count: number;
  resetTime: number;
}

@Injectable()
export class RateLimiterService {
  private readonly store = new Map<string, RateLimitRecord>();
  private readonly WINDOW_MS = 24 * 60 * 60 * 1000;
  private readonly MAX_REQUESTS = 5;

  /** Conta um envio, ou recusa se a pessoa já usou os do período. */
  consume(userId: string): void {
    const now = Date.now();
    const record = this.store.get(userId);

    if (!record || now > record.resetTime) {
      this.store.set(userId, { count: 1, resetTime: now + this.WINDOW_MS });
      return;
    }

    if (record.count >= this.MAX_REQUESTS) {
      const seconds = Math.ceil((record.resetTime - now) / 1000);
      throw new LimitReachedException(
        `Limite diário de análises atingido. Tente novamente em aproximadamente ${Math.ceil(seconds / 3600)} hora(s).`,
        seconds,
      );
    }
    record.count++;
  }

  /** Devolve um envio que não virou análise. */
  refund(userId: string): void {
    const record = this.store.get(userId);
    if (record?.count) record.count--;
  }
}
