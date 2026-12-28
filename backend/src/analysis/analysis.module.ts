import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ResumeModule } from '../resume/resume.module';
import { RateLimiterService } from '../shared/services/rate-limiter.service';
import { AIService } from './ai.service';
import { AnalysisController } from './analysis.controller';
import { AnalysisProcessor } from './analysis.processor';
import { ANALYSIS_QUEUE, AnalysisQueue } from './analysis.queue';
import { AnalysisService } from './analysis.service';
import { RescueService } from './rescue.service';
import { GeminiService } from './services/gemini.service';
import { PromptBuilderService } from './services/prompt-builder.service';
import { ScoreCalculationService } from './services/score-calculation.service';
import { SubmissionService } from './submission.service';

@Module({
  imports: [BullModule.registerQueue({ name: ANALYSIS_QUEUE }), ResumeModule],
  controllers: [AnalysisController],
  providers: [
    AnalysisService,
    SubmissionService,
    AnalysisQueue,
    AnalysisProcessor,
    RescueService,
    RateLimiterService,
    AIService,
    PromptBuilderService,
    ScoreCalculationService,
    GeminiService,
  ],
})
export class AnalysisModule {}
