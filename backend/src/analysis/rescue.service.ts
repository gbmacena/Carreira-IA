import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { SessionService } from '../auth/session.service';
import { aiLimits, AiStep } from '../limits/ai-limits.config';
import { PrismaService } from '../prisma/prisma.service';
import {
  ANALYSIS_STATUS,
  VALIDATION_ERRORS,
} from '../shared/config/constants.config';
import { Logger } from '../shared/utils/logger.util';
import { AnalysisQueue } from './analysis.queue';
import { AnalysisService } from './analysis.service';
import { RewriteJob, RUNNING } from './jobs/rewrite.job';

interface Stuck {
  id: string;
  requeueCount: number;
  waitingUntil: Date | null;
}

/**
 * Análise parada sem trabalho na fila ficaria assim para sempre. Acontece se o
 * Redis falha no envio, perde os dados, ou se o servidor cai no meio.
 */
@Injectable()
export class RescueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly analyses: AnalysisService,
    private readonly rewriteJob: RewriteJob,
    private readonly queue: AnalysisQueue,
    private readonly sessions: SessionService,
  ) {}

  async run(): Promise<void> {
    await this.rescueAnalyses();
    await this.rescueResumes();
    await this.sessions.removeExpired();
  }

  private async rescueAnalyses(): Promise<void> {
    const stuck = {
      status: { in: [ANALYSIS_STATUS.PENDING, ANALYSIS_STATUS.PROCESSING] },
      updatedAt: { lt: this.stuckBefore() },
    } satisfies Prisma.AnalysisWhereInput;
    const withoutText = { equals: Prisma.DbNull };

    // De antes de o texto ficar no banco: não há como continuar.
    const old = await this.prisma.analysis.findMany({
      where: { ...stuck, sourceLines: withoutText },
      select: { id: true },
    });
    for (const { id } of old) {
      await this.analyses.fail(id, VALIDATION_ERRORS.ANALYSIS_INTERRUPTED);
    }

    const waiting = await this.prisma.analysis.findMany({
      where: { ...stuck, NOT: { sourceLines: withoutText } },
      select: { id: true, requeueCount: true, waitingUntil: true },
    });
    for (const analysis of waiting) {
      const { id } = analysis;
      await this.requeue('analyze', analysis, {
        giveUp: () =>
          this.analyses.fail(id, VALIDATION_ERRORS.ANALYSIS_INTERRUPTED),
        reset: () =>
          this.prisma.analysis.updateMany({
            where: { id, ...stuck },
            data: {
              status: ANALYSIS_STATUS.PENDING,
              requeueCount: { increment: 1 },
            },
          }),
      });
    }
  }

  private async rescueResumes(): Promise<void> {
    const stuck = {
      status: { in: RUNNING },
      updatedAt: { lt: this.stuckBefore() },
    } satisfies Prisma.ResumeWhereInput;
    const waiting = await this.prisma.resume.findMany({
      where: stuck,
      select: { analysisId: true, requeueCount: true, waitingUntil: true },
    });
    for (const { analysisId, ...resume } of waiting) {
      await this.requeue(
        'rewrite',
        { id: analysisId, ...resume },
        {
          giveUp: () =>
            this.rewriteJob.fail(
              analysisId,
              VALIDATION_ERRORS.REWRITE_INTERRUPTED,
            ),
          reset: () =>
            this.prisma.resume.updateMany({
              where: { analysisId, ...stuck },
              data: { status: 'QUEUED', requeueCount: { increment: 1 } },
            }),
        },
      );
    }
  }

  private async requeue(
    step: AiStep,
    { id, requeueCount, waitingUntil }: Stuck,
    actions: {
      giveUp: () => Promise<unknown>;
      reset: () => Promise<{ count: number }>;
    },
  ): Promise<void> {
    if (await this.queue.has(step, id)) return;
    if (requeueCount >= aiLimits().rescue.maxRequeues) {
      await actions.giveUp();
      return;
    }

    Logger.warn('RescueService', 'Análise parada volta para a fila', {
      id,
      step,
    });
    if ((await actions.reset()).count === 0) return;
    const delay = (waitingUntil?.getTime() ?? 0) - Date.now();
    await this.queue.add(step, id, Math.max(0, delay));
  }

  private stuckBefore(): Date {
    return new Date(Date.now() - aiLimits().rescue.stuckAfterMs);
  }
}
