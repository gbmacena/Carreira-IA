import { Logger as NestLogger } from '@nestjs/common';

const withData = (message: string, data?: object) =>
  data ? `${message} - ${JSON.stringify(data)}` : message;

/**
 * O erro do Prisma traz os dados da consulta, como o e-mail, e só na última
 * linha o motivo.
 */
const reason = (error: any): string =>
  String(error.message || error)
    .trim()
    .split('\n')
    .pop();

/** Registre ids, nunca e-mail, nome de arquivo ou texto do currículo. */
export class Logger {
  static info(context: string, message: string, data?: object): void {
    NestLogger.log(withData(message, data), context);
  }

  static warn(context: string, message: string, data?: object): void {
    NestLogger.warn(withData(message, data), context);
  }

  static error(context: string, message: string, error?: any): void {
    NestLogger.error(
      error ? `${message} - ${reason(error)}` : message,
      undefined,
      context,
    );
  }
}
