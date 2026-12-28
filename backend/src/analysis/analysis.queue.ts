import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';
import { aiLimits, AiStep } from '../limits/ai-limits.config';
import { withTimeout } from '../shared/utils/with-timeout.util';

export const ANALYSIS_QUEUE = 'analysis';
export const RESCUE_JOB = 'rescue';

// Com o Redis fora do ar, a fila esperaria a volta dele com o pedido aberto.
const QUEUE_TIMEOUT_MS = 3000;

/** Trabalhos levam só o id: o texto do currículo fica no banco. */
@Injectable()
export class AnalysisQueue {
  constructor(@InjectQueue(ANALYSIS_QUEUE) private readonly queue: Queue) {}

  async add(step: AiStep, analysisId: string, delay = 0): Promise<void> {
    await withTimeout(
      this.queue.add(
        step,
        { analysisId },
        {
          // Um id por etapa: pedir de novo não cria um segundo trabalho.
          jobId: this.jobId(step, analysisId),
          delay,
          // Sem prioridade passa na frente: quem já respondeu não espera atrás
          // de quem acabou de enviar.
          ...(step === 'analyze' && { priority: 1 }),
          attempts: aiLimits().retryDelaysMs.length + 1,
          backoff: { type: 'custom' },
          removeOnComplete: true,
          removeOnFail: true,
        },
      ),
      QUEUE_TIMEOUT_MS,
    );
  }

  async has(step: AiStep, analysisId: string): Promise<boolean> {
    return Boolean(await this.queue.getJob(this.jobId(step, analysisId)));
  }

  /** Trabalho em andamento não sai: ele termina quieto, sem achar a análise. */
  async removeAll(analysisId: string): Promise<void> {
    const steps: AiStep[] = ['analyze', 'rewrite'];
    await withTimeout(
      Promise.all(
        steps.map((step) => this.queue.remove(this.jobId(step, analysisId))),
      ),
      QUEUE_TIMEOUT_MS,
    );
  }

  async scheduleRescue(): Promise<void> {
    await this.queue.upsertJobScheduler(
      RESCUE_JOB,
      { every: aiLimits().rescue.everyMs },
      {
        name: RESCUE_JOB,
        opts: { removeOnComplete: true, removeOnFail: true },
      },
    );
  }

  private jobId(step: AiStep, analysisId: string): string {
    return `${analysisId}-${step}`;
  }
}
