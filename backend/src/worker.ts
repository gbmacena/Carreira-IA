import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  // A API pode estar com PROCESS_QUEUE=false no mesmo .env.
  process.env.PROCESS_QUEUE = 'true';
  const app = await NestFactory.createApplicationContext(AppModule);
  app.enableShutdownHooks();

  console.log('🔄 Worker iniciado e aguardando jobs...');
}

bootstrap();
