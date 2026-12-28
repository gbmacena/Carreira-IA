import { Injectable } from '@nestjs/common';
import { Analysis, Prisma } from '@prisma/client';
import { aiLimits } from '../../limits/ai-limits.config';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ANALYSIS_STATUS,
  VALIDATION_ERRORS,
} from '../../shared/config/constants.config';
import { AiError } from '../../shared/errors/ai-error';
import { AIService, ResumeReading } from '../ai.service';
import { AnalysisService } from '../analysis.service';
import { createResume, readContact } from '../resume-data';
import { AiJob } from './ai-job';

/** Primeira chamada: a análise, as seções e as perguntas. */
@Injectable()
export class AnalyzeJob extends AiJob<Analysis> {
  protected readonly name = 'AnalyzeJob';

  constructor(
    private readonly prisma: PrismaService,
    private readonly aiService: AIService,
    private readonly analyses: AnalysisService,
  ) {
    super();
  }

  protected async start(id: string): Promise<Analysis | null> {
    const { count } = await this.prisma.analysis.updateMany({
      where: {
        id,
        status: { in: [ANALYSIS_STATUS.PENDING, ANALYSIS_STATUS.PROCESSING] },
      },
      data: { status: ANALYSIS_STATUS.PROCESSING, waitingUntil: null },
    });
    const analysis =
      count > 0 && (await this.prisma.analysis.findUnique({ where: { id } }));
    if (!analysis) return null;
    if (!analysis.sourceLines) {
      // Enviada antes de o texto ficar no banco.
      await this.analyses.fail(id, VALIDATION_ERRORS.ANALYSIS_INTERRUPTED);
      return null;
    }
    return analysis;
  }

  protected startedAt({ createdAt }: Analysis): Date {
    return createdAt;
  }

  protected async work(analysis: Analysis): Promise<void> {
    const result = await this.aiService.analyzeResume({
      analysisId: analysis.id,
      userId: analysis.userId,
      lines: analysis.sourceLines as string[],
      contact: readContact(analysis.contact),
      candidateLevel: analysis.candidateLevel,
      jobDescription: analysis.jobDescription,
    });
    await this.save(analysis.id, result);
  }

  /** Análise e currículo entram juntos, ou nenhum dos dois. */
  private async save(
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

  protected fail(id: string, message: string | null, error: Error) {
    // Texto recusado pelo filtro da IA gastou a chamada; o resto é falha nossa.
    const { callsPerResume } = aiLimits().person;
    const blocked = error instanceof AiError && error.kind === 'blocked';
    return this.analyses.fail(
      id,
      message ?? VALIDATION_ERRORS.ANALYSIS_FAILED,
      blocked ? callsPerResume - 1 : callsPerResume,
    );
  }

  protected async backToWaiting(
    id: string,
    waitingUntil: Date | null,
  ): Promise<boolean> {
    const { count } = await this.prisma.analysis.updateMany({
      where: { id, status: ANALYSIS_STATUS.PROCESSING },
      data: { status: ANALYSIS_STATUS.PENDING, waitingUntil },
    });
    return count > 0;
  }
}
