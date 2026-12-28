import { Injectable } from '@nestjs/common';
import { aiLimits, AiStep } from '../../limits/ai-limits.config';
import {
  ModelLimitService,
  Reservation,
} from '../../limits/model-limit.service';
import { PrismaService } from '../../prisma/prisma.service';
import { GEMINI_CONFIG } from '../../shared/config/gemini.config';
import { AiError, NoQuotaError } from '../../shared/errors/ai-error';
import { Logger } from '../../shared/utils/logger.util';
import { GeminiAnswer, GeminiService } from './gemini.service';

export interface AiTask<T> {
  step: AiStep;
  analysisId: string;
  userId: string;
  promptVersion: string;
  prompt: string;
  schema: unknown;
  /** Confere a resposta. Lança `AiError('invalid')` se estiver fora do formato. */
  parse: (text: string) => T;
}

/** Escolhe o modelo da etapa, respeita a cota e registra cada chamada. */
@Injectable()
export class AiRunnerService {
  constructor(
    private readonly gemini: GeminiService,
    private readonly limits: ModelLimitService,
    private readonly prisma: PrismaService,
  ) {}

  async run<T>(task: AiTask<T>): Promise<T> {
    const { models } = aiLimits().steps[task.step];
    let failure: AiError = null;
    let missing: AiError = null;
    let waits: Reservation['status'][] = [];

    for (const [index, model] of models.entries()) {
      const isLast = index === models.length - 1;
      // O último nunca descansa: sem ele, ninguém responderia.
      if (!isLast && (await this.limits.isPaused(model))) {
        waits = [...waits, 'minute'];
        continue;
      }
      const status = await this.reserve(model, task, isLast);
      if (status !== 'ok') {
        waits = [...waits, status];
        continue;
      }

      try {
        return await this.call(task, model, isLast);
      } catch (error) {
        if (!(error instanceof AiError) || error.permanent) throw error;

        if (error.kind === 'quota') {
          await this.limits.markExhausted(model);
          waits = [...waits, 'day'];
        } else if (error.kind === 'missing') {
          missing = error;
        } else {
          // Fora do formato: só mais um modelo, para não gastar a cota de todos.
          if (error.kind === 'invalid' && failure?.kind === 'invalid') {
            throw error;
          }
          if (error.kind === 'busy') await this.limits.pause(model);
          failure = error;
        }
      }
    }

    if (failure) throw failure;
    if (waits.includes('minute')) {
      throw new NoQuotaError(new Date(Date.now() + 60_000), false);
    }
    if (waits.length) throw new NoQuotaError(this.limits.nextReset(), true);
    throw missing;
  }

  /** Minuto cheio passa logo: espera a vaga antes de trocar de modelo. */
  private async reserve(
    model: string,
    { step, userId }: AiTask<unknown>,
    isLast: boolean,
  ): Promise<Reservation['status']> {
    const { maxRateWaitMs, maxRateWaitWithNextMs } = aiLimits();
    const deadline =
      Date.now() + (isLast ? maxRateWaitMs : maxRateWaitWithNextMs);
    for (;;) {
      const { status, waitMs } = await this.limits.reserve(model, step, userId);
      if (status !== 'minute' || Date.now() + waitMs > deadline) return status;
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }

  private async call<T>(
    task: AiTask<T>,
    model: string,
    isLast: boolean,
  ): Promise<T> {
    const start = Date.now();
    let answer: GeminiAnswer = null;
    let outcome = 'ok';
    try {
      answer = await this.gemini.generate({
        model,
        prompt: task.prompt,
        schema: task.schema,
        timeoutMs: isLast
          ? GEMINI_CONFIG.LAST_MODEL_TIMEOUT_MS
          : GEMINI_CONFIG.TIMEOUT_MS,
      });
      if (!answer.complete) throw new AiError('invalid');
      return task.parse(answer.text);
    } catch (error) {
      outcome = error instanceof AiError ? error.kind : 'error';
      throw error;
    } finally {
      await this.record(task, {
        model,
        outcome,
        durationMs: Date.now() - start,
        inputTokens: answer?.inputTokens,
        outputTokens: answer?.outputTokens,
        thoughtTokens: answer?.thoughtTokens,
      });
    }
  }

  /** Só números. Falhar aqui não pode derrubar a análise. */
  private async record(
    { analysisId, step, promptVersion }: AiTask<unknown>,
    numbers: {
      model: string;
      outcome: string;
      durationMs: number;
      inputTokens?: number;
      outputTokens?: number;
      thoughtTokens?: number;
    },
  ): Promise<void> {
    const data = { step, promptVersion, ...numbers };
    try {
      await this.prisma.aiCall
        .create({ data: { ...data, analysisId } })
        .catch((error) => {
          // A pessoa excluiu a análise durante a chamada.
          if (error?.code !== 'P2003') throw error;
          return this.prisma.aiCall.create({ data });
        });
    } catch (error) {
      Logger.error('AiRunnerService', 'Chamada não registrada', error);
    }
  }
}
