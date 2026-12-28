import { Global, Inject, Module, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { Logger } from '../shared/utils/logger.util';

export const REDIS = 'REDIS';

/**
 * Conexão para contagens e conferência de saúde. A fila tem as dela, porque o
 * worker precisa esperar para sempre e aqui a falha tem de aparecer logo.
 */
@Global()
@Module({
  providers: [
    {
      provide: REDIS,
      useFactory: () => {
        const redis = new Redis(
          process.env.REDIS_URL || 'redis://localhost:6379',
          { maxRetriesPerRequest: 1, connectTimeout: 3000 },
        );
        redis.on('error', (error) =>
          Logger.error('Redis', 'Conexão com o Redis falhou', error),
        );
        return redis;
      },
    },
  ],
  exports: [REDIS],
})
export class RedisModule implements OnModuleDestroy {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  onModuleDestroy() {
    this.redis.disconnect();
  }
}
