import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UserPayload } from '../shared/types/auth.types';
import { PersonLimitService } from './person-limit.service';
import { UsageResponse } from './usage.response';

@ApiTags('usage')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Sem login.' })
@Controller('usage')
@UseGuards(JwtAuthGuard)
export class UsageController {
  constructor(private readonly limits: PersonLimitService) {}

  @Get()
  @ApiOperation({ summary: 'Quantos currículos ainda cabem hoje' })
  @ApiOkResponse({ type: UsageResponse })
  @ApiServiceUnavailableResponse({ description: 'O Redis não respondeu.' })
  get(@CurrentUser() user: UserPayload): Promise<UsageResponse> {
    return this.limits.usage(user.userId);
  }
}
