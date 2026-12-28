import { Processor, WorkerHost } from '@nestjs/bullmq';
import { OnApplicationBootstrap } from '@nestjs/common';
import { Analysis, Prisma } from '@prisma/client';
import { DelayedError, Job, UnrecoverableError } from 'bullmq';
import { aiLimits } from '../limits/ai-limits.config';
import { PrismaService } from '../prisma/prisma.service';
import {
  ANALYSIS_STATUS,
  VALIDATION_ERRORS,
} from '../shared/config/constants.config';
import { AiError, NoQuotaError } from '../shared/errors/ai-error';
import { Logger } from '../shared/utils/logger.util';
import { AIService, ResumeReading } from './ai.service';
import { ANALYSIS_QUEUE, AnalysisQueue, RESCUE_JOB } from './analysis.queue';
import { AnalysisService } from './analysis.service';
import { RescueService } from './rescue.service';
import { createResume, readContact } from './resume-data';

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

  async process(job: Job, token?: string): Promise<void> {
    if (job.name === RESCUE_JOB) return this.rescue.run();
    return this.analyze(job, token);
  }

  private async analyze(
    job: Job<{ analysisId: string }>,
    token: string,
  ): Promise<void> {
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
      const result = await this.aiService.analyzeResume({
        analysisId,
        userId: analysis.userId,
        lines: analysis.sourceLines as string[],
        contact: readContact(analysis.contact),
        candidateLevel: analysis.candidateLevel,
        jobDescription: analysis.jobDescription,
      });
      await this.saveResult(analysisId, result);
    } catch (error) {
      if (error instanceof NoQuotaError) {
        await this.waitForQuota(job, token, analysis, error);
      } else {
        await this.handleFailure(job, error);
      }
    }
  }

  /** Análise e currículo entram juntos, ou nenhum dos dois. */
  private async saveResult(
    id: string,
    { analysis, resume }: ResumeReading,
  ): Promise<void> {
    await this.prisma.$transaction(async (prisma) => {
      const { count } = await prisma.analysis.updateMany({
        where: { id, status: ANALYSIS_STATUS.PROCESSING },
        data: {
          status: ANALYSIS_STATUS.COMPLETED,
          generalSummary: analysis.generalSummary.overallOverview,
          estimatedLevel: analysis.generalSummary.estimatedLevel,
          strengths: analysis.strengths,
          weaknesses: analysis.weaknesses,
          suggestions: analysis.suggestions,
          sectionFeedback: { ...analysis.sectionFeedback },
          jobMatch:
            'jobMatch' in analysis ? { ...analysis.jobMatch } : Prisma.DbNull,
          scores: { ...analysis.scores },
          overallScore: analysis.overallScore,
          atsScore: analysis.atsScore,
          completedAt: new Date(),
          sourceLines: Prisma.DbNull,
          contact: Prisma.DbNull,
        },
      });
      if (count === 0) return;

      await createResume(prisma, id, resume);
    });
  }

  /** Espera na fila sem gastar tentativa. */
  private async waitForQuota(
    job: Job,
    token: string,
    { id, createdAt }: Analysis,
    { until, dayIsOver, message }: NoQuotaError,
  ): Promise<void> {
    if (Date.now() - createdAt.getTime() >= aiLimits().maxQuotaWaitMs) {
      await this.analyses.fail(id, message);
      return;
    }

    if (await this.backToWaiting(id, dayIsOver ? until : null)) {
      await job.moveToDelayed(until.getTime(), token);
      throw new DelayedError();
    }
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
          this.callsToRefund(error),
        )
      : await this.backToWaiting(analysisId);

    if (!exists) return;
    throw permanent ? new UnrecoverableError(error.message) : error;
  }

  /** Texto recusado pelo filtro da IA gastou a chamada; o resto é falha nossa. */
  private callsToRefund(error: any): number {
    const { callsPerResume } = aiLimits().person;
    const blocked = error instanceof AiError && error.kind === 'blocked';
    return blocked ? callsPerResume - 1 : callsPerResume;
  }

  private async backToWaiting(
    id: string,
    waitingUntil: Date | null = null,
  ): Promise<boolean> {
    const { count } = await this.prisma.analysis.updateMany({
      where: { id, status: ANALYSIS_STATUS.PROCESSING },
      data: { status: ANALYSIS_STATUS.PENDING, waitingUntil },
    });
    return count > 0;
  }
}
