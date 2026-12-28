import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  Get,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { SessionService } from './session.service';
import {
  clearSessionCookie,
  readSessionCookie,
  setSessionCookie,
} from './session-cookie';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { CurrentUser } from './decorators/current-user.decorator';
import { EmailThrottlerGuard } from '../shared/guards/email-throttler.guard';
import { UserPayload } from '../shared/types/auth.types';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private sessions: SessionService,
  ) {}

  @Post('register')
  @UseGuards(ThrottlerGuard)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Registrar novo usuário' })
  @ApiResponse({ status: 201, description: 'Usuário registrado com sucesso.' })
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.start(await this.authService.register(dto), response);
  }

  @Post('login')
  @UseGuards(ThrottlerGuard, EmailThrottlerGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login do usuário' })
  @ApiResponse({ status: 200, description: 'Login realizado com sucesso.' })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.start(await this.authService.login(dto), response);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Troca o cookie da sessão e devolve novo acesso' })
  @ApiResponse({ status: 200, description: 'Sessão renovada.' })
  @ApiResponse({ status: 401, description: 'Sessão ausente ou vencida.' })
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    try {
      const session = await this.sessions.renew(readSessionCookie(request));
      return this.start(session, response);
    } catch (error) {
      if (error instanceof UnauthorizedException) clearSessionCookie(response);
      throw error;
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Encerra a sessão e apaga o cookie' })
  @ApiResponse({ status: 204, description: 'Sessão encerrada.' })
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    clearSessionCookie(response);
    await this.sessions.close(readSessionCookie(request));
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async me(@CurrentUser() user: UserPayload) {
    return {
      id: user.userId,
      name: user.name,
      email: user.email,
    };
  }

  /** O token de renovação vai só no cookie, fora do alcance do JavaScript. */
  private start<T extends { refreshToken: string }>(
    { refreshToken, ...body }: T,
    response: Response,
  ) {
    setSessionCookie(response, refreshToken);
    return body;
  }
}
