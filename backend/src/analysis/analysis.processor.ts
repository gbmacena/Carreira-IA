import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { AIService } from './ai.service';
import { Logger } from '../shared/utils/logger.util';
import {
  ANALYSIS_STATUS,
  VALIDATION_ERRORS,
} from '../shared/config/constants.config';
import {
  LOGGING_MESSAGES,
  formatLogMessage,
} from '../shared/config/logging.messages';
import * as fs from 'fs';

@Processor('analysis')
export class AnalysisProcessor extends WorkerHost {
  constructor(
    private prisma: PrismaService,
    private aiService: AIService,
  ) {
    super();
  }

  async process(job: Job) {
    const { analysisId, filePath, jobDescription, candidateLevel } = job.data;

    try {
      Logger.info('AnalysisProcessor', LOGGING_MESSAGES.PROCESSOR_STARTING, {
        analysisId,
      });

      await this.prisma.analysis.update({
        where: { id: analysisId },
        data: { status: ANALYSIS_STATUS.PROCESSING },
      });

      Logger.info('AnalysisProcessor', LOGGING_MESSAGES.PROCESSOR_READING_PDF, {
        filePath,
      });
      fs.readFileSync(filePath);

      Logger.info('AnalysisProcessor', LOGGING_MESSAGES.PROCESSOR_CALLING_AI, {
        candidateLevel,
      });
      const analysisResult = await this.aiService.analyzeResume(
        filePath,
        candidateLevel,
        jobDescription,
      );

      Logger.info('AnalysisProcessor', LOGGING_MESSAGES.PROCESSOR_SUCCESS);

      await this.prisma.analysis.update({
        where: { id: analysisId },
        data: {
          status: ANALYSIS_STATUS.COMPLETED,
          generalSummary:
            analysisResult.generalSummary?.overallOverview || null,
          estimatedLevel: analysisResult.generalSummary?.estimatedLevel || null,
          strengths: analysisResult.strengths || null,
          weaknesses: analysisResult.weaknesses || null,
          suggestions: analysisResult.suggestions || null,
          sectionFeedback: analysisResult.sectionFeedback || null,
          jobMatch: analysisResult.jobMatch || null,
          scores: analysisResult.scores || null,
          overallScore: analysisResult.overallScore ?? null,
          atsScore: analysisResult.atsScore ?? null,
          completedAt: new Date(),
        },
      });

      return { success: true, analysisId };
    } catch (error) {
      const errorMessage = error?.message || 'Erro desconhecido';

      Logger.error(
        'AnalysisProcessor',
        formatLogMessage(LOGGING_MESSAGES.PROCESSOR_ERROR, {
          id: analysisId,
          reason: errorMessage,
        }),
        error,
      );

      await this.prisma.analysis.update({
        where: { id: analysisId },
        data: {
          status: ANALYSIS_STATUS.FAILED,
          errorMessage: this.formatErrorMessage(errorMessage),
        },
      });

      throw error;
    }
  }

  /** Só as mensagens escritas para a tela saem daqui; o resto fica no log. */
  private formatErrorMessage(message: string): string {
    return (Object.values(VALIDATION_ERRORS) as string[]).includes(message)
      ? message
      : 'Erro ao processar análise. Tente novamente.';
  }
}
