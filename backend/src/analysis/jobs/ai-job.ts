import { DelayedError, Job, UnrecoverableError } from 'bullmq';
import { aiLimits } from '../../limits/ai-limits.config';
import { AiError, NoQuotaError } from '../../shared/errors/ai-error';
import { Logger } from '../../shared/utils/logger.util';

/**
 * Uma etapa da fila que chama a IA. Toda mudança de status confere o anterior:
 * se a pessoa excluiu a análise no meio, nenhuma linha muda e o trabalho
 * termina quieto.
 */
export abstract class AiJob<Record> {
  protected abstract readonly name: string;

  /** Marca como em andamento. Null se não há mais o que fazer. */
  protected abstract start(analysisId: string): Promise<Record | null>;
  protected abstract work(record: Record): Promise<void>;
  /** Desde quando a pessoa espera. */
  protected abstract startedAt(record: Record): Date;
  /** Volta a esperar. False se a análise não existe mais. */
  protected abstract backToWaiting(
    analysisId: string,
    until: Date | null,
  ): Promise<boolean>;
  /** Encerra com falha. False se a análise não existe mais. */
  protected abstract fail(
    analysisId: string,
    message: string | null,
    error: Error,
  ): Promise<boolean>;

  async run(job: Job<{ analysisId: string }>, token: string): Promise<void> {
    const record = await this.start(job.data.analysisId);
    if (!record) return;

    try {
      await this.work(record);
    } catch (error) {
      if (error instanceof NoQuotaError) {
        await this.waitForQuota(job, token, record, error);
      } else {
        await this.handleFailure(job, error);
      }
    }
  }

  /** Espera na fila sem gastar tentativa. */
  private async waitForQuota(
    job: Job<{ analysisId: string }>,
    token: string,
    record: Record,
    error: NoQuotaError,
  ): Promise<void> {
    const { analysisId } = job.data;
    const waited = Date.now() - this.startedAt(record).getTime();
    if (waited >= aiLimits().maxQuotaWaitMs) {
      await this.fail(analysisId, error.message, error);
      return;
    }

    const { until, dayIsOver } = error;
    if (await this.backToWaiting(analysisId, dayIsOver ? until : null)) {
      await job.moveToDelayed(until.getTime(), token);
      throw new DelayedError();
    }
  }

  /** Só a última tentativa vira falha na tela; antes dela, volta a esperar. */
  private async handleFailure(
    job: Job<{ analysisId: string }>,
    error: Error,
  ): Promise<void> {
    const { analysisId } = job.data;
    const permanent = error instanceof AiError && error.permanent;
    const isLast = permanent || job.attemptsMade + 1 >= job.opts.attempts;
    Logger.error(
      this.name,
      `Análise ${analysisId} falhou na tentativa ${job.attemptsMade + 1}`,
      error,
    );

    // O resto pode ter detalhe interno e fica só no log.
    const message = error instanceof AiError ? error.message : null;
    const exists = isLast
      ? await this.fail(analysisId, message, error)
      : await this.backToWaiting(analysisId, null);

    if (!exists) return;
    throw permanent ? new UnrecoverableError(error.message) : error;
  }
}
