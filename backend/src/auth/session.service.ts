import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import { createHash, randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { APP_CONFIG } from '../shared/config/app.config';
import { VALIDATION_ERRORS } from '../shared/config/constants.config';
import { Logger } from '../shared/utils/logger.util';

const USER_FIELDS = { id: true, name: true, email: true } as const;

/**
 * Cada login abre uma sessão. O token de renovação é trocado a cada uso, e os
 * tokens da mesma sessão levam o mesmo `sessionId`. O banco guarda só o hash:
 * quem copiar o banco não consegue entrar na conta de ninguém.
 */
@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async open(
    userId: string,
    sessionId: string = randomUUID(),
    prisma: Prisma.TransactionClient = this.prisma,
  ) {
    const accessToken = this.jwt.sign(
      { sub: userId },
      {
        secret: process.env.JWT_SECRET,
        expiresIn: APP_CONFIG.JWT_ACCESS_EXPIRATION,
      },
    );
    const refreshToken = this.jwt.sign(
      { sub: userId },
      {
        secret: process.env.JWT_REFRESH_SECRET,
        expiresIn: APP_CONFIG.JWT_REFRESH_EXPIRATION_MS / 1000,
        // Sem isto, dois tokens do mesmo segundo saem iguais, e o banco recusa.
        jwtid: randomUUID(),
      },
    );
    await prisma.refreshToken.create({
      data: {
        tokenHash: this.hash(refreshToken),
        userId,
        sessionId,
        expiresAt: new Date(Date.now() + APP_CONFIG.JWT_REFRESH_EXPIRATION_MS),
      },
    });
    return { accessToken, refreshToken };
  }

  async renew(token: string | undefined) {
    const current = await this.find(token);
    const { id, userId, sessionId, user } = current;

    return this.alone(sessionId, async (prisma) => {
      // A pessoa pode ter saído depois da busca acima.
      if (!(await prisma.refreshToken.count({ where: { id } }))) {
        throw this.invalid();
      }
      // Só o primeiro uso marca a hora da troca.
      await prisma.refreshToken.updateMany({
        where: { id, replacedAt: null },
        data: { replacedAt: new Date() },
      });
      const tokens = await this.open(userId, sessionId, prisma);
      return { user, ...tokens };
    });
  }

  /** Encerra a sessão inteira: outra aba pode ter um token mais novo. */
  async close(token: string | undefined): Promise<void> {
    if (!token) return;
    const record = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: this.hash(token) },
    });
    if (record) await this.closeSession(record.sessionId);
  }

  async removeExpired(): Promise<void> {
    await this.prisma.refreshToken.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });
  }

  private async find(token: string | undefined) {
    if (!token || !this.isSigned(token)) throw this.invalid();

    const record = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: this.hash(token) },
      include: { user: { select: USER_FIELDS } },
    });
    if (!record || record.expiresAt < new Date()) throw this.invalid();

    // Duas abas renovam ao mesmo tempo com o mesmo token, e isso é normal.
    // Bem depois da troca, o token só volta se foi copiado ou se a resposta
    // se perdeu. Nos dois casos a pessoa entra de novo.
    const tooLate = Date.now() - APP_CONFIG.REFRESH_REUSE_TOLERANCE_MS;
    if (record.replacedAt && record.replacedAt.getTime() < tooLate) {
      Logger.warn('SessionService', 'Token já trocado voltou a ser usado', {
        userId: record.userId,
      });
      await this.closeSession(record.sessionId);
      throw this.invalid();
    }
    return record;
  }

  /** O token já é longo e aleatório, então não precisa de um hash lento. */
  private hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private isSigned(token: string): boolean {
    try {
      this.jwt.verify(token, { secret: process.env.JWT_REFRESH_SECRET });
      return true;
    } catch {
      return false;
    }
  }

  private closeSession(sessionId: string) {
    return this.alone(sessionId, (prisma) =>
      prisma.refreshToken.deleteMany({ where: { sessionId } }),
    );
  }

  /**
   * Uma mudança por vez em cada sessão. Sem isto, sair durante uma renovação
   * apagava o token velho e deixava vivo o que estava sendo criado.
   */
  private alone<T>(
    sessionId: string,
    change: (prisma: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(async (prisma) => {
      await prisma.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${sessionId}))`;
      return change(prisma);
    });
  }

  private invalid() {
    return new UnauthorizedException(VALIDATION_ERRORS.INVALID_TOKEN);
  }
}
