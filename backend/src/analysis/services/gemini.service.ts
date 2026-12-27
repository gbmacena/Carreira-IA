import { Injectable } from '@nestjs/common';
import { GoogleGenAI } from '@google/genai';
import { Logger } from '../../shared/utils/logger.util';
import { AnalysisResult } from '../../shared/types/analysis.types';
import { GEMINI_CONFIG } from '../../shared/config/gemini.config';
import { VALIDATION_ERRORS } from '../../shared/config/constants.config';
import { LOGGING_MESSAGES } from '../../shared/config/logging.messages';
import {
  buildResponseSchema,
  findInvalidField,
} from '../config/response.config';

const BLOCKED_CODES = [
  'safety',
  'jailbreak',
  'prohibited_content',
  'blocklist',
  'recitation',
  'language',
  'spii',
  'content_blocked',
];

@Injectable()
export class GeminiService {
  private readonly ai: GoogleGenAI;
  private readonly model: string;

  constructor() {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      throw new Error(VALIDATION_ERRORS.API_KEY_NOT_CONFIGURED);
    }

    this.model = process.env.GEMINI_MODEL || GEMINI_CONFIG.DEFAULT_MODEL;
    this.ai = new GoogleGenAI({ apiKey });
    Logger.info('GeminiService', LOGGING_MESSAGES.GEMINI_INITIALIZED, {
      model: this.model,
    });
  }

  async analyze(prompt: string, withJob = false): Promise<AnalysisResult> {
    Logger.info('GeminiService', LOGGING_MESSAGES.GEMINI_CALLING);
    const interaction = await this.request(prompt, withJob);

    // `incomplete` é a resposta cortada no limite de tokens.
    if (interaction.status !== 'completed') {
      Logger.error(
        'GeminiService',
        LOGGING_MESSAGES.GEMINI_ERROR_PARSE,
        `status ${interaction.status}`,
      );
      throw new Error(VALIDATION_ERRORS.AI_INVALID_RESPONSE);
    }

    return this.parse(interaction.output_text, withJob);
  }

  private async request(prompt: string, withJob: boolean) {
    for (let attempt = 0; ; attempt++) {
      const isFallback = attempt > 0;
      try {
        return await this.ai.interactions.create(
          {
            model: isFallback ? GEMINI_CONFIG.FALLBACK_MODEL : this.model,
            input: prompt,
            // Não deixa o currículo guardado no histórico da API.
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: buildResponseSchema(withJob),
            },
            generation_config: {
              thinking_level: 'low',
              max_output_tokens: GEMINI_CONFIG.MAX_OUTPUT_TOKENS,
            },
          },
          // A repetição do próprio SDK falha no 503; a daqui cobre 429 e 503.
          {
            timeout_ms: isFallback
              ? GEMINI_CONFIG.FALLBACK_TIMEOUT_MS
              : GEMINI_CONFIG.TIMEOUT_MS,
            maxRetries: 0,
          },
        );
      } catch (error) {
        Logger.error(
          'GeminiService',
          LOGGING_MESSAGES.GEMINI_ERROR_CALL,
          error,
        );

        const delay = GEMINI_CONFIG.RETRY_DELAYS_MS[attempt];
        const busy = error?.status === 503 || error?.status === 429;
        // Sem status: tempo esgotado. Isso e cota no fim só se resolvem
        // trocando de modelo, então não se repetem no reserva.
        const onlyOtherModel =
          !error?.status || this.errorCode(error) === 'quota_exceeded';
        const retry = onlyOtherModel ? !isFallback : busy;
        if (!retry || delay === undefined) {
          throw new Error(this.describe(error));
        }
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  private errorCode(error: any): string | undefined {
    return error?.error?.error?.code ?? error?.error?.code;
  }

  /** Troca o erro da API por uma mensagem que pode aparecer na tela. */
  private describe(error: any): string {
    const status = error?.status;

    if (BLOCKED_CODES.includes(this.errorCode(error))) {
      return VALIDATION_ERRORS.AI_BLOCKED;
    }
    if (status === 429) {
      return VALIDATION_ERRORS.AI_LIMIT_REACHED;
    }
    if (
      status === 401 ||
      status === 403 ||
      /api.?key/i.test(error?.message ?? '')
    ) {
      return VALIDATION_ERRORS.AI_AUTH_FAILED;
    }
    // Sem status: tempo esgotado ou queda de conexão.
    if (!status || status >= 500) {
      return VALIDATION_ERRORS.AI_UNAVAILABLE;
    }
    return VALIDATION_ERRORS.AI_INVALID_RESPONSE;
  }

  private parse(content: string, withJob: boolean): AnalysisResult {
    try {
      const parsed = JSON.parse(content);

      const invalidField = findInvalidField(parsed, withJob);
      if (invalidField) {
        throw new Error(`campo fora do formato: ${invalidField}`);
      }

      Logger.info('GeminiService', LOGGING_MESSAGES.GEMINI_RESPONSE_PARSED);
      return parsed;
    } catch (error) {
      Logger.error('GeminiService', LOGGING_MESSAGES.GEMINI_ERROR_PARSE, error);
      throw new Error(VALIDATION_ERRORS.AI_INVALID_RESPONSE);
    }
  }
}
