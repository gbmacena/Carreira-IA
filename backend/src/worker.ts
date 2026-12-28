import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { AppLogger } from './shared/utils/log-context.util';
import { Logger } from './shared/utils/logger.util';

async function bootstrap() {
  // A API pode estar com PROCESS_QUEUE=false no mesmo .env.
  process.env.PROCESS_QUEUE = 'true';
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: new AppLogger(),
  });
  app.enableShutdownHooks();

  Logger.info('Worker', 'Esperando trabalhos da fila');
}

bootstrap().catch((error) => {
  Logger.error('Worker', 'O worker não subiu', error);
  process.exit(1);
});
