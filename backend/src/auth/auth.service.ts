import {
  Injectable,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { Logger } from '../shared/utils/logger.util';
import { VALIDATION_ERRORS } from '../shared/config/constants.config';
import { LOGGING_MESSAGES } from '../shared/config/logging.messages';
import { SessionService } from './session.service';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private sessions: SessionService,
  ) {}

  async register(dto: RegisterDto) {
    try {
      const existingUser = await this.findUserByEmail(dto.email);
      if (existingUser) {
        throw new ConflictException(VALIDATION_ERRORS.EMAIL_IN_USE);
      }

      const hashedPassword = await this.hashPassword(dto.password);
      const user = await this.createUser(dto.name, dto.email, hashedPassword);
      const tokens = await this.sessions.open(user.id);

      Logger.info('AuthService', LOGGING_MESSAGES.AUTH_REGISTRATION_SUCCESS, {
        userId: user.id,
      });

      return {
        user,
        ...tokens,
      };
    } catch (error) {
      Logger.error(
        'AuthService',
        LOGGING_MESSAGES.AUTH_ERROR_REGISTRATION,
        error,
      );
      if (error instanceof ConflictException) {
        throw error;
      }
      throw new Error(VALIDATION_ERRORS.REGISTRATION_FAILED);
    }
  }

  async login(dto: LoginDto) {
    try {
      const user = await this.validateUserCredentials(dto.email, dto.password);
      const tokens = await this.sessions.open(user.id);

      Logger.info('AuthService', LOGGING_MESSAGES.AUTH_LOGIN_SUCCESS, {
        userId: user.id,
      });

      return {
        user,
        ...tokens,
      };
    } catch (error) {
      Logger.error('AuthService', LOGGING_MESSAGES.AUTH_ERROR_LOGIN, error);
      throw error;
    }
  }

  private async findUserByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
    });
  }

  private async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 10);
  }

  private async createUser(
    name: string,
    email: string,
    hashedPassword: string,
  ) {
    return this.prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
      },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
      },
    });
  }

  private async validateUserCredentials(email: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new UnauthorizedException(VALIDATION_ERRORS.INVALID_CREDENTIALS);
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException(VALIDATION_ERRORS.INVALID_CREDENTIALS);
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
    };
  }
}
