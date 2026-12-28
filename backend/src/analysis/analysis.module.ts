import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { LimitsModule } from '../limits/limits.module';
import { ResumeModule } from '../resume/resume.module';
import { AIService } from './ai.service';
import { AnalysisController } from './analysis.controller';
import { AnalysisProcessor } from './analysis.processor';
import { ANALYSIS_QUEUE, AnalysisQueue } from './analysis.queue';
import { AnalysisService } from './analysis.service';
import { ResumeEditorService } from './editor/resume-editor.service';
import { AnalyzeJob } from './jobs/analyze.job';
import { RewriteJob } from './jobs/rewrite.job';
import { ResumeController } from './resume.controller';
import { RewriterService } from './rewrite/rewriter.service';
import { RescueService } from './rescue.service';
import { AiRunnerService } from './services/ai-runner.service';
import { GeminiService } from './services/gemini.service';
import { PromptBuilderService } from './services/prompt-builder.service';
import { ScoreCalculationService } from './services/score-calculation.service';
import { SubmissionService } from './submission.service';

@Module({
  imports: [
    BullModule.registerQueue({ name: ANALYSIS_QUEUE }),
    AuthModule,
    LimitsModule,
    ResumeModule,
  ],
  controllers: [AnalysisController, ResumeController],
  providers: [
    AnalysisService,
    SubmissionService,
    AnalysisQueue,
    AnalysisProcessor,
    AnalyzeJob,
    RewriteJob,
    RescueService,
    ResumeEditorService,
    RewriterService,
    AIService,
    PromptBuilderService,
    ScoreCalculationService,
    AiRunnerService,
    GeminiService,
  ],
})
export class AnalysisModule {}
