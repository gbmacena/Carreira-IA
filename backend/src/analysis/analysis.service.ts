import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { unlink } from 'fs/promises';
import { aiLimits } from '../limits/ai-limits.config';
import { PersonLimitService } from '../limits/person-limit.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  ANALYSIS_STATUS,
  VALIDATION_ERRORS,
} from '../shared/config/constants.config';
import { Logger } from '../shared/utils/logger.util';
import { AnalysisQueue } from './analysis.queue';
import { AnalysisDetail, AnalysisSummary } from './dto/analysis.response';

const SUMMARY_FIELDS = {
  id: true,
  fileName: true,
  status: true,
  createdAt: true,
  completedAt: true,
  estimatedLevel: true,
  errorMessage: true,
  waitingUntil: true,
  resume: { select: { status: true, waitingUntil: true } },
} satisfies Prisma.AnalysisSelect;

const DETAIL_FIELDS = {
  ...SUMMARY_FIELDS,
  candidateLevel: true,
  overallScore: true,
  atsScore: true,
  scores: true,
  generalSummary: true,
  strengths: true,
  weaknesses: true,
  suggestions: true,
  sectionFeedback: true,
  jobMatch: true,
} satisfies Prisma.AnalysisSelect;

@Injectable()
export class AnalysisService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: AnalysisQueue,
    private readonly limits: PersonLimitService,
  ) {}

  async list(userId: string): Promise<AnalysisSummary[]> {
    const analyses = await this.prisma.analysis.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: SUMMARY_FIELDS,
    });
    return analyses.map(({ resume, ...analysis }) => ({
      ...analysis,
      waitingUntil: analysis.waitingUntil ?? resume?.waitingUntil ?? null,
      resumeStatus: resume?.status ?? null,
    }));
  }

  async get(id: string, userId: string): Promise<AnalysisDetail> {
    const analysis = await this.prisma.analysis.findFirst({
      where: { id, userId },
      select: DETAIL_FIELDS,
    });
    if (!analysis) {
      throw new NotFoundException(VALIDATION_ERRORS.ANALYSIS_NOT_FOUND);
    }
    return analysis;
  }

  /** Vale em qualquer situação: o trabalho em andamento termina sem gravar. */
  async delete(id: string, userId: string): Promise<void> {
    const analysis = await this.prisma.analysis.findFirst({
      where: { id, userId },
      select: { filePath: true },
    });
    if (!analysis) {
      throw new NotFoundException(VALIDATION_ERRORS.ANALYSIS_NOT_FOUND);
    }

    // `deleteMany` não falha se outra aba excluiu antes.
    await this.prisma.analysis.deleteMany({ where: { id, userId } });
    await this.queue
      .removeAll(id)
      .catch((error) =>
        Logger.error('AnalysisService', 'Trabalho não saiu da fila', error),
      );
    if (analysis.filePath) await this.removeOldFile(analysis.filePath);
  }

  /**
   * Encerra uma análise que não vai terminar e devolve à pessoa as chamadas
   * que ela não recebeu. False se a análise não existe mais.
   */
  async fail(
    id: string,
    errorMessage: string,
    callsToRefund = aiLimits().person.callsPerResume,
  ): Promise<boolean> {
    const { count } = await this.prisma.analysis.updateMany({
      where: {
        id,
        status: { in: [ANALYSIS_STATUS.PENDING, ANALYSIS_STATUS.PROCESSING] },
      },
      data: {
        status: ANALYSIS_STATUS.FAILED,
        errorMessage,
        waitingUntil: null,
        // Livre para a pessoa enviar o mesmo currículo de novo.
        contentHash: null,
        sourceLines: Prisma.DbNull,
        contact: Prisma.DbNull,
      },
    });
    // Só quem mudou o status devolve: assim nunca volta em dobro.
    const analysis =
      count > 0 &&
      (await this.prisma.analysis.findUnique({
        where: { id },
        select: { userId: true, createdAt: true },
      }));
    if (!analysis) return false;

    await this.limits.refund(
      analysis.userId,
      analysis.createdAt,
      callsToRefund,
    );
    return true;
  }

  /** Análises antigas ainda têm o PDF no disco. */
  private async removeOldFile(filePath: string): Promise<void> {
    try {
      await unlink(filePath);
    } catch (error) {
      if (error.code !== 'ENOENT') {
        Logger.error('AnalysisService', 'PDF antigo não foi apagado', error);
      }
    }
  }
}
