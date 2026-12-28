import { Injectable } from '@nestjs/common';
import { AnalysisResult } from '../shared/types/analysis.types';
import { AiError } from '../shared/errors/ai-error';
import { Logger } from '../shared/utils/logger.util';
import { PROMPT_VERSION } from './config/prompts.config';
import {
  buildResponseSchema,
  findInvalidField,
} from './config/response.config';
import { AiRunnerService } from './services/ai-runner.service';
import { PromptBuilderService } from './services/prompt-builder.service';
import { ScoreCalculationService } from './services/score-calculation.service';

export interface ResumeToAnalyze {
  analysisId: string;
  userId: string;
  /** Já sem nome e contatos. */
  resumeText: string;
  candidateLevel?: string;
  jobDescription?: string;
}

@Injectable()
export class AIService {
  constructor(
    private readonly runner: AiRunnerService,
    private readonly prompts: PromptBuilderService,
    private readonly scores: ScoreCalculationService,
  ) {}

  async analyzeResume({
    analysisId,
    userId,
    resumeText,
    candidateLevel,
    jobDescription,
  }: ResumeToAnalyze): Promise<AnalysisResult> {
    const withJob = Boolean(jobDescription?.trim());
    const result = await this.runner.run({
      step: 'analyze',
      analysisId,
      userId,
      promptVersion: PROMPT_VERSION,
      prompt: withJob
        ? this.prompts.buildJobSpecificAnalysisPrompt(
            resumeText,
            jobDescription,
            candidateLevel,
          )
        : this.prompts.buildGeneralAnalysisPrompt(resumeText, candidateLevel),
      schema: buildResponseSchema(withJob),
      parse: (text) => this.parse(text, withJob),
    });

    result.overallScore = this.scores.calculateOverallScore(
      result.scores,
      candidateLevel,
    );
    if (withJob) this.validateAndCorrectATSScore(result);
    return result;
  }

  private parse(text: string, withJob: boolean): AnalysisResult {
    let result: AnalysisResult;
    try {
      result = JSON.parse(text);
    } catch {
      Logger.error('AIService', 'Resposta da IA não é JSON');
      throw new AiError('invalid');
    }

    const invalidField = findInvalidField(result, withJob);
    if (invalidField) {
      Logger.error('AIService', `Campo fora do formato: ${invalidField}`);
      throw new AiError('invalid');
    }
    return result;
  }

  private validateAndCorrectATSScore(parsed: any): void {
    if (parsed.jobMatch && parsed.jobMatch.adherencePercentage !== undefined) {
      const adherence = parsed.jobMatch.adherencePercentage;

      if (adherence < 30 && parsed.atsScore > 45) {
        Logger.warn(
          'AIService',
          `Incoerência detectada: adherencePercentage=${adherence}% mas atsScore=${parsed.atsScore}. Ajustando ATS para 35`,
        );
        parsed.atsScore = 35;
      }

      if (
        adherence >= 30 &&
        adherence <= 50 &&
        (parsed.atsScore < 35 || parsed.atsScore > 65)
      ) {
        const correctedATS = Math.round(adherence * 1.2);
        Logger.warn(
          'AIService',
          `ATS ajustado de ${parsed.atsScore} para ${correctedATS} baseado em adherencePercentage=${adherence}%`,
        );
        parsed.atsScore = correctedATS;
      }

      if (adherence > 75 && parsed.atsScore < 75) {
        Logger.warn(
          'AIService',
          `ATS muito baixo (${parsed.atsScore}) para adherencePercentage=${adherence}%. Aumentando para 80`,
        );
        parsed.atsScore = 80;
      }
    }

    Logger.info('AIService', `ATS Score validado e final: ${parsed.atsScore}`);
  }
}
