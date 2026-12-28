import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash } from 'crypto';
import { PersonLimitService } from '../limits/person-limit.service';
import { PrismaService } from '../prisma/prisma.service';
import { PdfReaderService } from '../resume/pdf-reader.service';
import {
  buildResumeText,
  ResumeText,
  sourceContact,
} from '../resume/resume-text';
import { APP_CONFIG } from '../shared/config/app.config';
import { VALIDATION_ERRORS } from '../shared/config/constants.config';
import { Logger } from '../shared/utils/logger.util';
import { AnalysisQueue } from './analysis.queue';
import { PROMPT_VERSION } from './config/prompts.config';
import { CreatedAnalysis } from './dto/analysis.response';
import { CreateAnalysisDto } from './dto/create-analysis.dto';

const CREATED_FIELDS = {
  id: true,
  status: true,
  createdAt: true,
} satisfies Prisma.AnalysisSelect;

export interface Submission {
  analysis: CreatedAnalysis;
  /** False quando a pessoa já tinha enviado o mesmo currículo. */
  created: boolean;
}

@Injectable()
export class SubmissionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pdfReader: PdfReaderService,
    private readonly limits: PersonLimitService,
    private readonly queue: AnalysisQueue,
  ) {}

  /** O PDF só existe durante o envio. */
  async submit(
    userId: string,
    file: Express.Multer.File,
    fields: CreateAnalysisDto,
  ): Promise<Submission> {
    this.validateFile(file);
    const text = buildResumeText(await this.pdfReader.read(file.buffer));
    const contentHash = this.hash(text.original, fields);

    const same = await this.findSame(userId, contentHash);
    if (same) return { analysis: same, created: false };

    const now = new Date();
    let analysis: CreatedAnalysis;
    try {
      analysis = await this.create(
        userId,
        file,
        fields,
        text,
        contentHash,
        now,
      );
    } catch (error) {
      if (error?.code !== 'P2002') throw error;

      // Dois envios iguais ao mesmo tempo: vale o que gravou primeiro.
      const first = await this.findSame(userId, contentHash);
      if (first) return { analysis: first, created: false };
      throw new ConflictException(VALIDATION_ERRORS.SUBMISSION_CONFLICT);
    }

    // Cobra depois de gravar: quem perde a corrida entre envios iguais não
    // chega aqui, e nunca há cobrança sem análise.
    try {
      await this.limits.charge(userId, now);
    } catch (error) {
      await this.prisma.analysis.deleteMany({ where: { id: analysis.id } });
      throw error;
    }

    try {
      await this.queue.add('analyze', analysis.id);
    } catch (error) {
      // A rotina de resgate põe na fila depois.
      Logger.error('SubmissionService', 'Análise fora da fila', error);
    }
    return { analysis, created: true };
  }

  private validateFile(file: Express.Multer.File): void {
    if (!file) {
      throw new BadRequestException(VALIDATION_ERRORS.FILE_NOT_PROVIDED);
    }

    if (!APP_CONFIG.ALLOWED_MIME_TYPES.includes(file.mimetype as any)) {
      throw new BadRequestException(VALIDATION_ERRORS.ONLY_PDF_ALLOWED);
    }

    // O tipo vem do navegador; a assinatura fica no começo do próprio arquivo.
    if (!file.buffer.subarray(0, 1024).includes('%PDF-')) {
      throw new BadRequestException(VALIDATION_ERRORS.NOT_A_REAL_PDF);
    }
  }

  private hash(
    lines: string[],
    { jobDescription, candidateLevel }: CreateAnalysisDto,
  ): string {
    return createHash('sha256')
      .update(
        JSON.stringify([
          lines,
          jobDescription ?? null,
          candidateLevel ?? null,
          PROMPT_VERSION,
        ]),
      )
      .digest('hex');
  }

  private findSame(
    userId: string,
    contentHash: string,
  ): Promise<CreatedAnalysis | null> {
    return this.prisma.analysis.findUnique({
      where: { userId_contentHash: { userId, contentHash } },
      select: CREATED_FIELDS,
    });
  }

  private create(
    userId: string,
    file: Express.Multer.File,
    { jobDescription, candidateLevel }: CreateAnalysisDto,
    text: ResumeText,
    contentHash: string,
    createdAt: Date,
  ): Promise<CreatedAnalysis> {
    return this.prisma.analysis.create({
      data: {
        userId,
        // O multer lê o nome como latin1, mas o navegador manda em UTF-8.
        fileName: Buffer.from(file.originalname, 'latin1').toString('utf8'),
        jobDescription,
        candidateLevel,
        contentHash,
        promptVersion: PROMPT_VERSION,
        sourceLines: text.hidden,
        contact: { ...sourceContact(text) },
        // O dia da cobrança: é para ele que o limite volta, se falhar.
        createdAt,
      },
      select: CREATED_FIELDS,
    });
  }
}
