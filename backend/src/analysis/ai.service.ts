import { Injectable } from '@nestjs/common';
import {
  buildResume,
  ResumeDraft,
  StructureSource,
} from '../resume/structure/resume-structure';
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

export interface ResumeToAnalyze extends StructureSource {
  analysisId: string;
  userId: string;
  candidateLevel?: string;
}

export interface ResumeReading {
  analysis: AnalysisResult;
  resume: ResumeDraft;
}

@Injectable()
export class AIService {
  constructor(
    private readonly runner: AiRunnerService,
    private readonly prompts: PromptBuilderService,
    private readonly scores: ScoreCalculationService,
  ) {}

  /** Primeira chamada: a análise, as seções do currículo e as perguntas. */
  async analyzeResume({
    analysisId,
    userId,
    candidateLevel,
    ...source
  }: ResumeToAnalyze): Promise<ResumeReading> {
    const job = source.jobDescription?.trim();
    const withJob = Boolean(job);
    const { analysis, resume } = await this.runner.run({
      step: 'analyze',
      analysisId,
      userId,
      promptVersion: PROMPT_VERSION,
      prompt: this.prompts.buildAnalysisPrompt(
        source.lines,
        job,
        candidateLevel,
      ),
      schema: buildResponseSchema(withJob),
      parse: (text) => this.parse(text, withJob, source),
    });

    analysis.overallScore = this.scores.calculateOverallScore(
      analysis.scores,
      candidateLevel,
    );
    if (withJob) this.validateAndCorrectATSScore(analysis);
    return { analysis, resume };
  }

  private parse(
    text: string,
    withJob: boolean,
    source: StructureSource,
  ): ResumeReading {
    let answer: any;
    try {
      answer = JSON.parse(text);
    } catch {
      Logger.error('AIService', 'Resposta da IA não é JSON');
      throw new AiError('invalid');
    }

    const invalidField = findInvalidField(answer?.analysis, withJob);
    if (invalidField) {
      Logger.error('AIService', `Campo fora do formato: ${invalidField}`);
      throw new AiError('invalid');
    }

    const resume = buildResume(answer.structure, answer.questions, source);
    if (!resume) {
      Logger.error('AIService', 'A divisão do currículo perdeu linhas demais');
      throw new AiError('invalid');
    }
    return { analysis: answer.analysis, resume };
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
