import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { NoNullCharacterPipe } from './shared/pipes/no-null-character.pipe';
import { requestId } from './shared/utils/log-context.util';

const DEFAULT_ORIGINS = 'http://localhost:3000,https://carreira-ia.vercel.app';

/** Regras de entrada da API. Os testes e2e usam as mesmas. */
export function configureApp(app: NestExpressApplication): void {
  app.use(requestId);

  // Atrás de um proxy, diz quantos existem até a API. Sem isso, todo mundo
  // teria o IP do proxy e dividiria o mesmo limite de tentativas de login.
  app.set('trust proxy', Number(process.env.TRUST_PROXY) || 0);

  app.useGlobalPipes(
    new NoNullCharacterPipe(),
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.enableCors({
    origin: (process.env.CORS_ORIGINS || DEFAULT_ORIGINS)
      .split(',')
      .map((origin) => origin.trim()),
    credentials: true,
    // Sem isso a tela não lê o nome do PDF nem o número de páginas.
    exposedHeaders: ['Content-Disposition', 'X-Resume-Pages', 'X-Request-Id'],
  });
}
