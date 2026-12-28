import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Res,
  UploadedFile,
  UseFilters,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiPayloadTooLargeResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Response } from 'express';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { APP_CONFIG } from '../shared/config/app.config';
import { FileTooLargeFilter } from '../shared/errors/file-too-large.filter';
import { LimitReachedFilter } from '../shared/errors/limit-reached';
import { UserThrottlerGuard } from '../shared/guards/user-throttler.guard';
import { UserPayload } from '../shared/types/auth.types';
import { AnalysisService } from './analysis.service';
import {
  AnalysisDetail,
  AnalysisSummary,
  CreatedAnalysis,
} from './dto/analysis.response';
import {
  CreateAnalysisDto,
  CreateAnalysisForm,
} from './dto/create-analysis.dto';
import { SubmissionService } from './submission.service';

@ApiTags('analyses')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Sem login.' })
@Controller('analyses')
@UseGuards(JwtAuthGuard)
export class AnalysisController {
  constructor(
    private readonly analyses: AnalysisService,
    private readonly submissions: SubmissionService,
  ) {}

  @Post()
  @UseGuards(UserThrottlerGuard)
  // Ler o PDF custa processamento mesmo quando ele é recusado.
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @UseFilters(LimitReachedFilter, FileTooLargeFilter)
  @UseInterceptors(
    // Para de ler ao passar do limite. O +1 deixa entrar o arquivo de 5 MB exatos.
    FileInterceptor('file', {
      limits: { fileSize: APP_CONFIG.MAX_FILE_SIZE + 1 },
    }),
  )
  @ApiOperation({ summary: 'Envia um currículo para análise' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ type: CreateAnalysisForm })
  @ApiCreatedResponse({ type: CreatedAnalysis })
  @ApiOkResponse({
    type: CreatedAnalysis,
    description:
      'O mesmo currículo, com a mesma vaga e o mesmo nível, já tinha sido enviado. Devolve a análise que existe.',
  })
  @ApiBadRequestResponse({ description: 'Arquivo ou campo inválido.' })
  @ApiPayloadTooLargeResponse({ description: 'Arquivo acima de 5 MB.' })
  @ApiUnprocessableEntityResponse({
    description: 'PDF sem texto ou longo demais.',
  })
  @ApiTooManyRequestsResponse({
    description: 'Limite de envios. `Retry-After` traz a espera em segundos.',
  })
  @ApiServiceUnavailableResponse({ description: 'O Redis não respondeu.' })
  async create(
    @CurrentUser() user: UserPayload,
    @UploadedFile() file: Express.Multer.File,
    @Body() fields: CreateAnalysisDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<CreatedAnalysis> {
    const { analysis, created } = await this.submissions.submit(
      user.userId,
      file,
      fields,
    );
    response.status(created ? HttpStatus.CREATED : HttpStatus.OK);
    return analysis;
  }

  @Get()
  @ApiOperation({
    summary: 'Lista as análises, da mais nova para a mais velha',
  })
  @ApiOkResponse({ type: [AnalysisSummary] })
  list(@CurrentUser() user: UserPayload): Promise<AnalysisSummary[]> {
    return this.analyses.list(user.userId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Abre uma análise' })
  @ApiOkResponse({ type: AnalysisDetail })
  @ApiNotFoundResponse({ description: 'Não existe ou é de outra pessoa.' })
  get(
    @Param('id') id: string,
    @CurrentUser() user: UserPayload,
  ): Promise<AnalysisDetail> {
    return this.analyses.get(id, user.userId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Exclui uma análise, mesmo em andamento' })
  @ApiNoContentResponse({ description: 'Excluída.' })
  @ApiNotFoundResponse({ description: 'Não existe ou é de outra pessoa.' })
  delete(
    @Param('id') id: string,
    @CurrentUser() user: UserPayload,
  ): Promise<void> {
    return this.analyses.delete(id, user.userId);
  }
}
