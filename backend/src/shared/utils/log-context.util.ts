import { ConsoleLogger, LogLevel } from '@nestjs/common';
import { AsyncLocalStorage } from 'async_hooks';
import { randomUUID } from 'crypto';
import { NextFunction, Request, Response } from 'express';

const current = new AsyncLocalStorage<string>();

/** Tudo o que for registrado dentro de `run` sai com este id. */
export const withLogId = <T>(id: string, run: () => T): T =>
  current.run(id, run);

/** Dá um id a cada pedido e o devolve, para achar as linhas dele no log. */
export function requestId(_: Request, res: Response, next: NextFunction) {
  const id = randomUUID();
  res.setHeader('X-Request-Id', id);
  withLogId(id, next);
}

/** Põe o id do pedido ou do trabalho em cada linha, inclusive nas do Nest. */
export class AppLogger extends ConsoleLogger {
  protected formatMessage(
    level: LogLevel,
    message: unknown,
    pid: string,
    formattedLevel: string,
    context: string,
    timestamp: string,
  ): string {
    const id = current.getStore();
    return super.formatMessage(
      level,
      message,
      pid,
      formattedLevel,
      id ? `[${id}] ${context}` : context,
      timestamp,
    );
  }
}
