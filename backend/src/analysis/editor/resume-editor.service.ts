import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma, ResumeStatus, ResumeTemplate } from '@prisma/client';
import { PersonLimitService } from '../../limits/person-limit.service';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ResumePdf,
  ResumePdfService,
} from '../../resume/pdf/resume-pdf.service';
import { VALIDATION_ERRORS } from '../../shared/config/constants.config';
import { Logger } from '../../shared/utils/logger.util';
import { AnalysisQueue } from '../analysis.queue';
import { AnswerDto, DecideItemDto, UpdateResumeDto } from '../dto/resume.dto';
import {
  ContactResponse,
  ItemResponse,
  ResumeResponse,
} from '../dto/resume.response';
import { finalContent } from './final-content';

const ITEM_FIELDS = {
  id: true,
  originalText: true,
  suggestedText: true,
  blockReason: true,
  decision: true,
  editedText: true,
} satisfies Prisma.ResumeItemSelect;

const RESUME_FIELDS = {
  status: true,
  template: true,
  waitingUntil: true,
  errorMessage: true,
  contact: true,
  structure: true,
  items: { select: ITEM_FIELDS, orderBy: { position: 'asc' } },
  questions: {
    select: { id: true, itemId: true, kind: true, text: true, answer: true },
    orderBy: { position: 'asc' },
  },
} satisfies Prisma.ResumeSelect;

// Pedir de novo não gasta o limite da pessoa, mas gasta a cota do site.
const MAX_REWRITE_CALLS = 12;
const CAN_REWRITE: ResumeStatus[] = ['QUESTIONS', 'FAILED'];

/** Tudo aqui procura pela análise e pela pessoa: a de outra é como se não existisse. */
@Injectable()
export class ResumeEditorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: AnalysisQueue,
    private readonly limits: PersonLimitService,
    private readonly pdf: ResumePdfService,
  ) {}

  async get(analysisId: string, userId: string): Promise<ResumeResponse> {
    const resume = await this.prisma.resume.findFirst({
      where: { analysisId, analysis: { userId } },
      select: RESUME_FIELDS,
    });
    if (!resume) throw this.notFound();

    const { structure, contact, ...rest } = resume;
    return {
      ...rest,
      contact: contact as unknown as ContactResponse,
      sections: structure as unknown as ResumeResponse['sections'],
    };
  }

  /** Guarda as respostas e manda os trechos para a fila. */
  async rewrite(
    analysisId: string,
    userId: string,
    answers: AnswerDto[],
  ): Promise<ResumeStatus> {
    const resume = await this.prisma.resume.findFirst({
      where: { analysisId, analysis: { userId } },
      select: {
        id: true,
        status: true,
        questions: { select: { id: true } },
        analysis: { select: { createdAt: true } },
        _count: { select: { items: true } },
      },
    });
    if (!resume) throw this.notFound();

    const known = new Set(resume.questions.map(({ id }) => id));
    if (answers.some(({ questionId }) => !known.has(questionId))) {
      throw new UnprocessableEntityException(
        VALIDATION_ERRORS.QUESTION_FROM_ANOTHER_RESUME,
      );
    }
    if (resume.status === 'FAILED') await this.checkRetries(analysisId);

    const isEmpty = resume._count.items === 0;
    const status = isEmpty ? 'READY' : 'QUEUED';
    await this.prisma.$transaction(async (prisma) => {
      // Dois cliques ou duas abas: só o primeiro muda o status.
      const { count } = await prisma.resume.updateMany({
        where: { id: resume.id, status: { in: CAN_REWRITE } },
        data: {
          status,
          answeredAt: new Date(),
          readyAt: isEmpty ? new Date() : null,
          errorMessage: null,
          requeueCount: 0,
        },
      });
      if (count === 0) {
        throw new ConflictException(VALIDATION_ERRORS.REWRITE_ALREADY_SENT);
      }
      for (const { questionId, text } of answers) {
        await prisma.resumeQuestion.update({
          where: { id: questionId },
          data: { answer: text || null },
        });
      }
    });

    if (isEmpty) {
      // A segunda chamada não vai acontecer: volta para o limite da pessoa.
      await this.limits.refund(userId, resume.analysis.createdAt, 1);
      return status;
    }
    try {
      await this.queue.add('rewrite', analysisId);
    } catch (error) {
      // A rotina de resgate põe na fila depois.
      Logger.error('ResumeEditorService', 'Reescrita fora da fila', error);
    }
    return status;
  }

  async decide(
    analysisId: string,
    itemId: string,
    userId: string,
    { decision, editedText }: DecideItemDto,
  ): Promise<ItemResponse> {
    await this.requireReady(analysisId, userId);
    const where = { id: itemId, resume: { analysisId, analysis: { userId } } };
    const find = () =>
      this.prisma.resumeItem.findFirst({ where, select: ITEM_FIELDS });

    const item = await find();
    if (item && decision === 'ACCEPTED' && !item.suggestedText) {
      throw new BadRequestException(VALIDATION_ERRORS.ITEM_WITHOUT_SUGGESTION);
    }
    // `updateMany` não falha se outra aba excluiu a análise agora.
    await this.prisma.resumeItem.updateMany({
      where,
      data: {
        decision,
        editedText: decision === 'EDITED' ? editedText : null,
      },
    });
    const saved = await find();
    if (!saved) throw new NotFoundException(VALIDATION_ERRORS.ITEM_NOT_FOUND);
    return saved;
  }

  /** Aceita só o que a pessoa ainda não decidiu. */
  async decidePending(
    analysisId: string,
    userId: string,
    decision: 'ACCEPTED',
  ): Promise<number> {
    await this.requireReady(analysisId, userId);
    const { count } = await this.prisma.resumeItem.updateMany({
      where: {
        resume: { analysisId, analysis: { userId } },
        decision: 'PENDING',
        suggestedText: { not: null },
      },
      data: { decision },
    });
    return count;
  }

  async update(
    analysisId: string,
    userId: string,
    { contact, template }: UpdateResumeDto,
  ): Promise<ResumeResponse> {
    const { contact: current } = await this.get(analysisId, userId);
    const changes = Object.fromEntries(
      Object.entries(contact ?? {}).filter(([, value]) => value !== undefined),
    );
    await this.prisma.resume.updateMany({
      where: { analysisId, analysis: { userId } },
      data: {
        ...(template && { template }),
        ...(contact && {
          contact: {
            ...current,
            ...changes,
          } as unknown as Prisma.InputJsonObject,
        }),
      },
    });
    return this.get(analysisId, userId);
  }

  /** Feito a cada pedido: o PDF nunca fica guardado. */
  async createPdf(
    analysisId: string,
    userId: string,
    template?: ResumeTemplate,
  ): Promise<ResumePdf & { name: string | null }> {
    const resume = await this.prisma.resume.findFirst({
      where: { analysisId, analysis: { userId } },
      include: { items: true },
    });
    if (!resume) throw this.notFound();
    // Se a reescrita falhou, a pessoa ainda pode sair com as frases dela.
    if (resume.status !== 'READY' && resume.status !== 'FAILED') {
      throw new ConflictException(VALIDATION_ERRORS.RESUME_NOT_READY);
    }

    const content = finalContent(resume);
    const pdf = await this.pdf.create(content, template ?? resume.template);
    return { ...pdf, name: content.contact.name };
  }

  private async requireReady(
    analysisId: string,
    userId: string,
  ): Promise<void> {
    const resume = await this.prisma.resume.findFirst({
      where: { analysisId, analysis: { userId } },
      select: { status: true },
    });
    if (!resume) throw this.notFound();
    if (resume.status !== 'READY') {
      throw new ConflictException(VALIDATION_ERRORS.RESUME_NOT_READY);
    }
  }

  private async checkRetries(analysisId: string): Promise<void> {
    const calls = await this.prisma.aiCall.count({
      where: { analysisId, step: 'rewrite' },
    });
    if (calls >= MAX_REWRITE_CALLS) {
      throw new ConflictException(VALIDATION_ERRORS.REWRITE_TOO_MANY);
    }
  }

  private notFound() {
    return new NotFoundException(VALIDATION_ERRORS.RESUME_NOT_FOUND);
  }
}
