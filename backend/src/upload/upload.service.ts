import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { PdfReaderService } from '../resume/pdf-reader.service';
import { buildResumeText } from '../resume/resume-text';
import { APP_CONFIG } from '../shared/config/app.config';
import { isValidCandidateLevel } from '../shared/config/candidates.config';
import {
  ANALYSIS_STATUS,
  VALIDATION_ERRORS,
} from '../shared/config/constants.config';
import { LOGGING_MESSAGES } from '../shared/config/logging.messages';
import { RateLimiterService } from '../shared/services/rate-limiter.service';
import { Logger } from '../shared/utils/logger.util';

@Injectable()
export class UploadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pdfReader: PdfReaderService,
    private readonly rateLimiter: RateLimiterService,
    @InjectQueue('analysis') private readonly analysisQueue: Queue,
  ) {}

  /** O PDF só existe durante o envio: fica o texto, já sem nome e contatos. */
  async uploadFile(
    file: Express.Multer.File,
    userId: string,
    jobDescription?: string,
    candidateLevel?: string,
  ) {
    this.validateFile(file);
    this.validateFields(jobDescription, candidateLevel);

    const { hidden } = buildResumeText(await this.pdfReader.read(file.buffer));
    // Só conta depois de saber que o currículo pode ser analisado.
    this.rateLimiter.consume(userId);

    const analysis = await this.createAnalysisRecord(
      userId,
      this.decodeFileName(file.originalname),
      jobDescription,
      candidateLevel,
    );
    await this.queueAnalysisJob(
      analysis.id,
      hidden.join('\n'),
      jobDescription,
      candidateLevel,
    );

    Logger.info('UploadService', LOGGING_MESSAGES.UPLOAD_FILE_QUEUED, {
      analysisId: analysis.id,
    });
    return {
      id: analysis.id,
      status: analysis.status,
      createdAt: analysis.createdAt,
    };
  }

  /** O multer lê o nome como latin1, mas o navegador manda em UTF-8. */
  private decodeFileName(fileName: string): string {
    return Buffer.from(fileName, 'latin1').toString('utf8');
  }

  private validateFile(file: Express.Multer.File): void {
    if (!file) {
      throw new BadRequestException(VALIDATION_ERRORS.FILE_NOT_PROVIDED);
    }

    if (!APP_CONFIG.ALLOWED_MIME_TYPES.includes(file.mimetype as any)) {
      throw new BadRequestException(VALIDATION_ERRORS.ONLY_PDF_ALLOWED);
    }

    if (file.size > APP_CONFIG.MAX_FILE_SIZE) {
      throw new BadRequestException(
        `${VALIDATION_ERRORS.FILE_TOO_LARGE} (máximo ${APP_CONFIG.MAX_FILE_SIZE / (1024 * 1024)}MB)`,
      );
    }

    // O tipo vem do navegador; a assinatura fica no começo do próprio arquivo.
    if (!file.buffer.subarray(0, 1024).includes('%PDF-')) {
      throw new BadRequestException(VALIDATION_ERRORS.NOT_A_REAL_PDF);
    }
  }

  private validateFields(
    jobDescription?: string,
    candidateLevel?: string,
  ): void {
    if (candidateLevel && !isValidCandidateLevel(candidateLevel)) {
      throw new BadRequestException(VALIDATION_ERRORS.INVALID_LEVEL);
    }

    if (jobDescription?.length > APP_CONFIG.MAX_JOB_DESCRIPTION_LENGTH) {
      throw new BadRequestException(VALIDATION_ERRORS.JOB_TOO_LONG);
    }
  }

  private async createAnalysisRecord(
    userId: string,
    fileName: string,
    jobDescription?: string,
    candidateLevel?: string,
  ) {
    try {
      return await this.prisma.analysis.create({
        data: {
          userId,
          fileName,
          filePath: '',
          status: ANALYSIS_STATUS.PENDING,
          jobDescription: jobDescription || null,
          candidateLevel: candidateLevel || null,
        },
      });
    } catch (error) {
      Logger.error(
        'UploadService',
        LOGGING_MESSAGES.UPLOAD_ERROR_RECORD,
        error,
      );
      throw new BadRequestException(VALIDATION_ERRORS.ANALYSIS_RECORD_FAILED);
    }
  }

  private async queueAnalysisJob(
    analysisId: string,
    resumeText: string,
    jobDescription?: string,
    candidateLevel?: string,
  ): Promise<void> {
    try {
      await this.analysisQueue.add(
        'process-analysis',
        { analysisId, resumeText, jobDescription, candidateLevel },
        // O texto do currículo não fica no Redis depois do trabalho.
        { removeOnComplete: true, removeOnFail: true },
      );
    } catch (error) {
      Logger.error('UploadService', LOGGING_MESSAGES.UPLOAD_ERROR_QUEUE, error);
      throw new BadRequestException(VALIDATION_ERRORS.ANALYSIS_QUEUE_FAILED);
    }
  }
}
