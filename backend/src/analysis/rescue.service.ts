import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { aiLimits } from '../limits/ai-limits.config';
import { PrismaService } from '../prisma/prisma.service';
import {
  ANALYSIS_STATUS,
  VALIDATION_ERRORS,
} from '../shared/config/constants.config';
import { Logger } from '../shared/utils/logger.util';
import { AnalysisQueue } from './analysis.queue';
import { AnalysisService } from './analysis.service';

/**
 * Análise parada sem trabalho na fila ficaria assim para sempre. Acontece se o
 * Redis falha no envio, perde os dados, ou se o servidor cai no meio.
 */
@Injectable()
export class RescueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly analyses: AnalysisService,
    private readonly queue: AnalysisQueue,
  ) {}

  async run(): Promise<void> {
    const { stuckAfterMs, maxRequeues } = aiLimits().rescue;
    const stuck = {
      status: { in: [ANALYSIS_STATUS.PENDING, ANALYSIS_STATUS.PROCESSING] },
      updatedAt: { lt: new Date(Date.now() - stuckAfterMs) },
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
    for (const { id, requeueCount, waitingUntil } of waiting) {
      if (await this.queue.has(id)) continue;

      if (requeueCount >= maxRequeues) {
        await this.analyses.fail(id, VALIDATION_ERRORS.ANALYSIS_INTERRUPTED);
        continue;
      }
      Logger.warn('RescueService', 'Análise parada volta para a fila', { id });
      await this.prisma.analysis.updateMany({
        where: { id, ...stuck },
        data: {
          status: ANALYSIS_STATUS.PENDING,
          requeueCount: { increment: 1 },
        },
      });
      const delay = (waitingUntil?.getTime() ?? 0) - Date.now();
      await this.queue.add(id, Math.max(0, delay));
    }
  }
}
