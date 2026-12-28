import { Processor, WorkerHost } from '@nestjs/bullmq';
import { OnApplicationBootstrap } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Job, UnrecoverableError } from 'bullmq';
import { aiLimits } from '../limits/ai-limits.config';
import { PrismaService } from '../prisma/prisma.service';
import {
  ANALYSIS_STATUS,
  VALIDATION_ERRORS,
} from '../shared/config/constants.config';
import { AiError } from '../shared/errors/ai-error';
import { Logger } from '../shared/utils/logger.util';
import { AIService } from './ai.service';
import { ANALYSIS_QUEUE, AnalysisQueue, RESCUE_JOB } from './analysis.queue';
import { AnalysisService } from './analysis.service';
import { RescueService } from './rescue.service';

/**
 * Toda mudança de status confere o anterior. Se a pessoa excluiu a análise no
 * meio, nenhuma linha muda e o trabalho termina quieto.
 */
@Processor(ANALYSIS_QUEUE, {
  autorun: false,
  concurrency: 3,
  settings: {
    backoffStrategy: (attempt: number) => aiLimits().retryDelaysMs[attempt - 1],
  },
})
export class AnalysisProcessor
  extends WorkerHost
  implements OnApplicationBootstrap
{
  constructor(
    private readonly prisma: PrismaService,
    private readonly aiService: AIService,
    private readonly analyses: AnalysisService,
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

  async process(job: Job): Promise<void> {
    if (job.name === RESCUE_JOB) return this.rescue.run();
    return this.analyze(job);
  }

  private async analyze(job: Job<{ analysisId: string }>): Promise<void> {
    const { analysisId } = job.data;
    const { count } = await this.prisma.analysis.updateMany({
      where: {
        id: analysisId,
        status: { in: [ANALYSIS_STATUS.PENDING, ANALYSIS_STATUS.PROCESSING] },
      },
      data: { status: ANALYSIS_STATUS.PROCESSING, waitingUntil: null },
    });
    const analysis =
      count > 0 &&
      (await this.prisma.analysis.findUnique({ where: { id: analysisId } }));
    if (!analysis) return;
    if (!analysis.sourceLines) {
      // Enviada antes de o texto ficar no banco.
      await this.analyses.fail(
        analysisId,
        VALIDATION_ERRORS.ANALYSIS_INTERRUPTED,
      );
      return;
    }

    try {
      const result = await this.aiService.analyzeResume(
        (analysis.sourceLines as string[]).join('\n'),
        analysis.candidateLevel,
        analysis.jobDescription,
      );
      await this.saveResult(analysisId, result);
    } catch (error) {
      await this.handleFailure(job, error);
    }
  }

  private async saveResult(id: string, result: any): Promise<void> {
    await this.prisma.analysis.updateMany({
      where: { id, status: ANALYSIS_STATUS.PROCESSING },
      data: {
        status: ANALYSIS_STATUS.COMPLETED,
        generalSummary: result.generalSummary.overallOverview,
        estimatedLevel: result.generalSummary.estimatedLevel,
        strengths: result.strengths,
        weaknesses: result.weaknesses,
        suggestions: result.suggestions,
        sectionFeedback: result.sectionFeedback,
        jobMatch: result.jobMatch ?? Prisma.DbNull,
        scores: result.scores,
        overallScore: result.overallScore,
        atsScore: result.atsScore,
        completedAt: new Date(),
        sourceLines: Prisma.DbNull,
        contact: Prisma.DbNull,
      },
    });
  }

  /** Só a última tentativa vira falha na tela; antes dela, volta a esperar. */
  private async handleFailure(job: Job, error: any): Promise<void> {
    const { analysisId } = job.data;
    const permanent = error instanceof AiError && error.permanent;
    const isLast = permanent || job.attemptsMade + 1 >= job.opts.attempts;
    Logger.error(
      'AnalysisProcessor',
      `Análise ${analysisId} falhou na tentativa ${job.attemptsMade + 1}`,
      error,
    );

    const exists = isLast
      ? await this.analyses.fail(
          analysisId,
          // O resto pode ter detalhe interno e fica só no log.
          error instanceof AiError
            ? error.message
            : VALIDATION_ERRORS.ANALYSIS_FAILED,
        )
      : await this.backToWaiting(analysisId);

    if (!exists) return;
    throw permanent ? new UnrecoverableError(error.message) : error;
  }

  private async backToWaiting(id: string): Promise<boolean> {
    const { count } = await this.prisma.analysis.updateMany({
      where: { id, status: ANALYSIS_STATUS.PROCESSING },
      data: { status: ANALYSIS_STATUS.PENDING },
    });
    return count > 0;
  }
}
