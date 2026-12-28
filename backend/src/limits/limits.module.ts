import { Module, OnModuleInit } from '@nestjs/common';
import { checkAiLimits } from './ai-limits.config';
import { ModelLimitService } from './model-limit.service';
import { PersonLimitService } from './person-limit.service';
import { UsageController } from './usage.controller';

@Module({
  controllers: [UsageController],
  providers: [PersonLimitService, ModelLimitService],
  exports: [PersonLimitService, ModelLimitService],
})
export class LimitsModule implements OnModuleInit {
  onModuleInit() {
    checkAiLimits();
  }
}
