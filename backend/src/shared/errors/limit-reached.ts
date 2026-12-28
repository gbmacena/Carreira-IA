import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';

export class LimitReachedException extends HttpException {
  constructor(
    message: string,
    readonly retryAfterSeconds: number,
  ) {
    super(
      { statusCode: HttpStatus.TOO_MANY_REQUESTS, message },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}

/** Diz também no cabeçalho quando dá para tentar de novo. */
@Catch(LimitReachedException)
export class LimitReachedFilter implements ExceptionFilter {
  catch(exception: LimitReachedException, host: ArgumentsHost) {
    host
      .switchToHttp()
      .getResponse<Response>()
      .set('Retry-After', String(exception.retryAfterSeconds))
      .status(exception.getStatus())
      .json(exception.getResponse());
  }
}
