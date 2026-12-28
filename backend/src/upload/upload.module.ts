import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ResumeModule } from '../resume/resume.module';
import { RateLimiterService } from '../shared/services/rate-limiter.service';
import { UploadController } from './upload.controller';
import { UploadService } from './upload.service';

@Module({
  imports: [BullModule.registerQueue({ name: 'analysis' }), ResumeModule],
  controllers: [UploadController],
  providers: [UploadService, RateLimiterService],
})
export class UploadModule {}
