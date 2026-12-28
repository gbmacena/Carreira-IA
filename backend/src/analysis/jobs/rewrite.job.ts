import { Injectable } from '@nestjs/common';
import { Prisma, ResumeStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { VALIDATION_ERRORS } from '../../shared/config/constants.config';
import { RewriterService } from '../rewrite/rewriter.service';
import { ResumeToRewrite, REWRITE_FIELDS } from '../rewrite/rewrite-plan';
import { AiJob } from './ai-job';

export const RUNNING: ResumeStatus[] = ['QUEUED', 'PROCESSING'];

/** Segunda chamada: escreve de novo só os trechos a melhorar. */
@Injectable()
export class RewriteJob extends AiJob<ResumeToRewrite> {
  protected readonly name = 'RewriteJob';

  constructor(
    private readonly prisma: PrismaService,
    private readonly rewriter: RewriterService,
  ) {
    super();
  }

  protected async start(analysisId: string): Promise<ResumeToRewrite | null> {
    const { count } = await this.prisma.resume.updateMany({
      where: { analysisId, status: { in: RUNNING } },
      data: { status: 'PROCESSING', waitingUntil: null },
    });
    if (count === 0) return null;
    return this.prisma.resume.findUnique({
      where: { analysisId },
      include: REWRITE_FIELDS,
    });
  }

  protected startedAt({ answeredAt, createdAt }: ResumeToRewrite): Date {
    return answeredAt ?? createdAt;
  }

  protected async work(resume: ResumeToRewrite): Promise<void> {
    const suggestions = await this.rewriter.rewrite(resume);
    await this.prisma.$transaction(async (prisma) => {
      const { count } = await prisma.resume.updateMany({
        where: { id: resume.id, status: 'PROCESSING' },
        data: { status: 'READY', readyAt: new Date() },
      });
      if (count === 0) return;

      for (const { itemId, text, strong, blockReason } of suggestions) {
        await prisma.resumeItem.update({
          where: { id: itemId },
          data: {
            suggestedText: text,
            strong: strong.length ? strong : Prisma.DbNull,
            blockReason,
          },
        });
      }
    });
  }

  /** Não devolve o limite: a pessoa pode pedir de novo sem gastar outro. */
  async fail(analysisId: string, message: string | null): Promise<boolean> {
    const { count } = await this.prisma.resume.updateMany({
      where: { analysisId, status: { in: RUNNING } },
      data: {
        status: 'FAILED',
        errorMessage: message ?? VALIDATION_ERRORS.REWRITE_FAILED,
        waitingUntil: null,
      },
    });
    return count > 0;
  }

  protected async backToWaiting(
    analysisId: string,
    waitingUntil: Date | null,
  ): Promise<boolean> {
    const { count } = await this.prisma.resume.updateMany({
      where: { analysisId, status: 'PROCESSING' },
      data: { status: 'QUEUED', waitingUntil },
    });
    return count > 0;
  }
}
