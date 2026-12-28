import {
  Controller,
  Get,
  Inject,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import Redis from 'ioredis';
import { PrismaService } from '../prisma/prisma.service';
import { REDIS } from '../redis/redis.module';
import { Logger } from '../shared/utils/logger.util';
import { withTimeout } from '../shared/utils/with-timeout.util';
import { HealthResponse } from './health.response';

const CHECK_TIMEOUT_MS = 3000;

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(REDIS) private readonly redis: Redis,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Confere a API, o banco e o Redis' })
  @ApiOkResponse({ type: HealthResponse })
  @ApiServiceUnavailableResponse({
    description: 'O banco ou o Redis não respondeu.',
    type: HealthResponse,
  })
  async health(): Promise<HealthResponse> {
    const [database, redis] = await Promise.all([
      this.check('banco', () => this.prisma.$queryRaw`SELECT 1`),
      this.check('Redis', () => this.redis.ping()),
    ]);
    const healthy = database === 'ok' && redis === 'ok';
    const body: HealthResponse = {
      status: healthy ? 'ok' : 'error',
      timestamp: new Date().toISOString(),
      service: 'Resume Analysis API',
      checks: { database, redis },
    };

    if (!healthy) throw new ServiceUnavailableException(body);
    return body;
  }

  private async check(
    name: string,
    run: () => Promise<unknown>,
  ): Promise<'ok' | 'down'> {
    try {
      await withTimeout(run(), CHECK_TIMEOUT_MS);
      return 'ok';
    } catch (error) {
      Logger.error('HealthController', `Sem resposta do ${name}`, error);
      return 'down';
    }
  }
}
