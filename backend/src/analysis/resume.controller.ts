import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Response } from 'express';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UserThrottlerGuard } from '../shared/guards/user-throttler.guard';
import { UserPayload } from '../shared/types/auth.types';
import {
  DecideAllDto,
  DecideItemDto,
  PdfQueryDto,
  RewriteDto,
  UpdateResumeDto,
} from './dto/resume.dto';
import {
  DecideAllResponse,
  ItemResponse,
  ResumeResponse,
  RewriteResponse,
} from './dto/resume.response';
import { ResumeEditorService } from './editor/resume-editor.service';

@ApiTags('resume')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Sem login.' })
@ApiNotFoundResponse({
  description:
    'Não existe, é de outra pessoa ou a análise é de antes do currículo novo.',
})
@Controller('analyses/:id/resume')
@UseGuards(JwtAuthGuard)
export class ResumeController {
  constructor(private readonly editor: ResumeEditorService) {}

  @Get()
  @ApiOperation({ summary: 'Abre o currículo, com os trechos e as perguntas' })
  @ApiOkResponse({ type: ResumeResponse })
  get(
    @Param('id') id: string,
    @CurrentUser() user: UserPayload,
  ): Promise<ResumeResponse> {
    return this.editor.get(id, user.userId);
  }

  @Post('rewrite')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Envia as respostas e pede a reescrita' })
  @ApiAcceptedResponse({ type: RewriteResponse })
  @ApiBadRequestResponse({ description: 'Resposta acima de 300 caracteres.' })
  @ApiConflictResponse({ description: 'As respostas já foram enviadas.' })
  @ApiUnprocessableEntityResponse({
    description: 'Pergunta de outro currículo.',
  })
  async rewrite(
    @Param('id') id: string,
    @CurrentUser() user: UserPayload,
    @Body() { answers }: RewriteDto,
  ): Promise<RewriteResponse> {
    return { status: await this.editor.rewrite(id, user.userId, answers) };
  }

  @Patch('items/:itemId')
  @ApiOperation({ summary: 'Aceita, recusa ou edita um trecho' })
  @ApiOkResponse({ type: ItemResponse })
  @ApiBadRequestResponse({
    description: 'Edição sem texto, ou trecho sem sugestão para aceitar.',
  })
  @ApiConflictResponse({ description: 'A reescrita não terminou.' })
  decide(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @CurrentUser() user: UserPayload,
    @Body() decision: DecideItemDto,
  ): Promise<ItemResponse> {
    return this.editor.decide(id, itemId, user.userId, decision);
  }

  @Patch('items')
  @ApiOperation({ summary: 'Aceita as sugestões ainda sem decisão' })
  @ApiOkResponse({ type: DecideAllResponse })
  @ApiConflictResponse({ description: 'A reescrita não terminou.' })
  async decideAll(
    @Param('id') id: string,
    @CurrentUser() user: UserPayload,
    @Body() { decision }: DecideAllDto,
  ): Promise<DecideAllResponse> {
    return {
      updated: await this.editor.decidePending(id, user.userId, decision),
    };
  }

  @Patch()
  @ApiOperation({ summary: 'Muda o topo do currículo ou o visual' })
  @ApiOkResponse({ type: ResumeResponse })
  @ApiBadRequestResponse({ description: 'Campo inválido.' })
  update(
    @Param('id') id: string,
    @CurrentUser() user: UserPayload,
    @Body() changes: UpdateResumeDto,
  ): Promise<ResumeResponse> {
    return this.editor.update(id, user.userId, changes);
  }

  @Get('pdf')
  @UseGuards(UserThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Gera o PDF' })
  @ApiProduces('application/pdf')
  @ApiOkResponse({
    description: '`X-Resume-Pages` traz o número de páginas.',
    schema: { type: 'string', format: 'binary' },
  })
  @ApiBadRequestResponse({ description: 'Visual desconhecido.' })
  @ApiConflictResponse({ description: 'O currículo não está pronto.' })
  @ApiTooManyRequestsResponse({ description: 'Mais de 30 por minuto.' })
  async pdf(
    @Param('id') id: string,
    @CurrentUser() user: UserPayload,
    @Query() { template }: PdfQueryDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const { file, pages, name } = await this.editor.createPdf(
      id,
      user.userId,
      template,
    );
    const fileName = `${['Currículo', name].filter(Boolean).join(' - ')}.pdf`;
    response.set({
      'X-Resume-Pages': String(pages),
      'Cache-Control': 'private, no-store',
    });
    return new StreamableFile(file, {
      type: 'application/pdf',
      length: file.length,
      disposition: `attachment; filename="curriculo.pdf"; filename*=UTF-8''${encodeFileName(fileName)}`,
    });
  }
}

/** `encodeURIComponent` deixa passar aspas e parênteses, que quebram o cabeçalho. */
const encodeFileName = (name: string) =>
  encodeURIComponent(name.replace(/[/\\\p{Cc}\p{Cs}]/gu, ' ')).replace(
    /['()*]/g,
    (sign) => `%${sign.charCodeAt(0).toString(16).toUpperCase()}`,
  );
