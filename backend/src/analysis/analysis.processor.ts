import { Processor, WorkerHost } from '@nestjs/bullmq';
import { OnApplicationBootstrap } from '@nestjs/common';
import { Job } from 'bullmq';
import { aiLimits } from '../limits/ai-limits.config';
import { withLogId } from '../shared/utils/log-context.util';
import { Logger } from '../shared/utils/logger.util';
import { ANALYSIS_QUEUE, AnalysisQueue, RESCUE_JOB } from './analysis.queue';
import { AnalyzeJob } from './jobs/analyze.job';
import { RewriteJob } from './jobs/rewrite.job';
import { RescueService } from './rescue.service';

@Processor(ANALYSIS_QUEUE, {
  autorun: false,
  concurrency: 3,
  // Uma tentativa leva até 160 s. Se o servidor engasgar e não renovar a trava a
  // tempo, outro worker não repete a chamada.
  lockDuration: 3 * 60_000,
  settings: {
    backoffStrategy: (attempt: number) => aiLimits().retryDelaysMs[attempt - 1],
  },
})
export class AnalysisProcessor
  extends WorkerHost
  implements OnApplicationBootstrap
{
  constructor(
    private readonly analyzeJob: AnalyzeJob,
    private readonly rewriteJob: RewriteJob,
    private readonly rescue: RescueService,
    private readonly queue: AnalysisQueue,
  ) {
    super();
  }

  /** Com `PROCESS_QUEUE=false` a API só recebe, e o worker processa. */
  onApplicationBootstrap() {
    if (process.env.PROCESS_QUEUE === 'false') return;

    const report = (error: Error) =>
      Logger.error('AnalysisProcessor', 'Falha na fila', error);
    this.worker.on('error', report);
    this.worker.run().catch(report);
    this.queue.scheduleRescue().catch(report);
  }

  async process(job: Job, token?: string): Promise<void> {
    if (job.name === RESCUE_JOB) return this.rescue.run();
    const step = job.name === 'rewrite' ? this.rewriteJob : this.analyzeJob;
    return withLogId(job.id, () => step.run(job, token));
  }
}
