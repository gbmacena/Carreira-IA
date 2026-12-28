import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';
import { aiLimits } from '../limits/ai-limits.config';
import { withTimeout } from '../shared/utils/with-timeout.util';

export const ANALYSIS_QUEUE = 'analysis';
export const ANALYZE_JOB = 'analyze';
export const RESCUE_JOB = 'rescue';

// Com o Redis fora do ar, a fila esperaria a volta dele com o pedido aberto.
const QUEUE_TIMEOUT_MS = 3000;

/** Trabalhos levam só o id: o texto do currículo fica no banco. */
@Injectable()
export class AnalysisQueue {
  constructor(@InjectQueue(ANALYSIS_QUEUE) private readonly queue: Queue) {}

  async add(analysisId: string, delay = 0): Promise<void> {
    await withTimeout(
      this.queue.add(
        ANALYZE_JOB,
        { analysisId },
        {
          // Um id por etapa: pedir de novo não cria um segundo trabalho.
          jobId: this.jobId(analysisId),
          delay,
          attempts: aiLimits().retryDelaysMs.length + 1,
          backoff: { type: 'custom' },
          removeOnComplete: true,
          removeOnFail: true,
        },
      ),
      QUEUE_TIMEOUT_MS,
    );
  }

  async has(analysisId: string): Promise<boolean> {
    return Boolean(await this.queue.getJob(this.jobId(analysisId)));
  }

  /** Trabalho em andamento não sai: ele termina quieto, sem achar a análise. */
  async remove(analysisId: string): Promise<void> {
    await withTimeout(
      this.queue.remove(this.jobId(analysisId)),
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

  private jobId(analysisId: string): string {
    return `${analysisId}-${ANALYZE_JOB}`;
  }
}
