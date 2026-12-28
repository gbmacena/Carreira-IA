import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { LimitsModule } from '../limits/limits.module';
import { ResumeModule } from '../resume/resume.module';
import { AIService } from './ai.service';
import { AnalysisController } from './analysis.controller';
import { AnalysisProcessor } from './analysis.processor';
import { ANALYSIS_QUEUE, AnalysisQueue } from './analysis.queue';
import { AnalysisService } from './analysis.service';
import { RescueService } from './rescue.service';
import { AiRunnerService } from './services/ai-runner.service';
import { GeminiService } from './services/gemini.service';
import { PromptBuilderService } from './services/prompt-builder.service';
import { ScoreCalculationService } from './services/score-calculation.service';
import { SubmissionService } from './submission.service';

@Module({
  imports: [
    BullModule.registerQueue({ name: ANALYSIS_QUEUE }),
    LimitsModule,
    ResumeModule,
  ],
  controllers: [AnalysisController],
  providers: [
    AnalysisService,
    SubmissionService,
    AnalysisQueue,
    AnalysisProcessor,
    RescueService,
    AIService,
    PromptBuilderService,
    ScoreCalculationService,
    AiRunnerService,
    GeminiService,
  ],
})
export class AnalysisModule {}
