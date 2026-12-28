import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  PayloadTooLargeException,
} from '@nestjs/common';
import { Response } from 'express';
import { VALIDATION_ERRORS } from '../config/constants.config';

/** O aviso do multer vem em inglês. */
@Catch(PayloadTooLargeException)
export class FileTooLargeFilter implements ExceptionFilter {
  catch(exception: PayloadTooLargeException, host: ArgumentsHost) {
    const statusCode = exception.getStatus();
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(statusCode)
      .json({ statusCode, message: VALIDATION_ERRORS.FILE_TOO_LARGE });
  }
}
