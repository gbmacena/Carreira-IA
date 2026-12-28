import {
  BadRequestException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { existsSync } from 'fs';
import * as path from 'path';
import { Worker } from 'worker_threads';
import { Logger } from '../shared/utils/logger.util';
import type { PdfContent } from './pdf-reader.worker';
import { RESUME_CONFIG, RESUME_ERRORS } from './resume.config';

@Injectable()
export class PdfReaderService {
  private reading = 0;
  private readonly waiting: (() => void)[] = [];

  /**
   * Lê o PDF fora da thread principal: arquivo malfeito não trava a API nem
   * leva a memória dela.
   */
  async read(file: Buffer): Promise<PdfContent> {
    await this.takeTurn();
    let content: PdfContent;
    try {
      content = await this.readInThread(file);
    } finally {
      this.reading--;
      this.waiting.shift()?.();
    }

    const length = content.lines.join('\n').length;
    if (content.pages > RESUME_CONFIG.MAX_PAGES) {
      throw new UnprocessableEntityException(RESUME_ERRORS.TOO_LONG);
    }
    if (length > RESUME_CONFIG.MAX_CHARS) {
      throw new UnprocessableEntityException(RESUME_ERRORS.TOO_LONG);
    }
    if (length < RESUME_CONFIG.MIN_CHARS) {
      throw new UnprocessableEntityException(RESUME_ERRORS.SCANNED);
    }
    return content;
  }

  private async takeTurn(): Promise<void> {
    while (this.reading >= RESUME_CONFIG.MAX_PARALLEL_READS) {
      await new Promise<void>((resolve) => this.waiting.push(resolve));
    }
    this.reading++;
  }

  private readInThread(file: Buffer): Promise<PdfContent> {
    return new Promise((resolve, reject) => {
      const worker = this.startWorker(file);
      const fail = (reason: string, exception: Error) => {
        Logger.warn('PdfReaderService', `PDF não lido: ${reason}`);
        reject(exception);
      };
      const timer = setTimeout(() => {
        fail(
          'tempo esgotado',
          new UnprocessableEntityException(RESUME_ERRORS.TOO_SLOW),
        );
        worker.terminate();
      }, RESUME_CONFIG.READ_TIMEOUT_MS);

      worker.on('message', ({ content, error }) => {
        if (content) return resolve(content);
        fail(
          error,
          new BadRequestException(
            error === 'PasswordException'
              ? RESUME_ERRORS.PROTECTED
              : RESUME_ERRORS.UNREADABLE,
          ),
        );
      });
      worker.on('error', (error) =>
        fail(error.message, new BadRequestException(RESUME_ERRORS.UNREADABLE)),
      );
      // Depois de uma resposta, o `reject` daqui não tem efeito.
      worker.on('exit', () => {
        clearTimeout(timer);
        reject(new BadRequestException(RESUME_ERRORS.UNREADABLE));
      });
    });
  }

  private startWorker(file: Buffer): Worker {
    const options = {
      workerData: file,
      // Avisos do leitor sobre fontes não interessam ao log da API.
      stdout: true,
      stderr: true,
      resourceLimits: {
        maxOldGenerationSizeMb: RESUME_CONFIG.READER_MEMORY_MB,
      },
    };
    const compiled = path.join(__dirname, 'pdf-reader.worker.js');
    if (existsSync(compiled)) return new Worker(compiled, options);

    // Nos testes só existe o .ts.
    const source = path.join(__dirname, 'pdf-reader.worker.ts');
    return new Worker(
      `require('ts-node/register/transpile-only'); require(${JSON.stringify(source)});`,
      { ...options, eval: true },
    );
  }
}
