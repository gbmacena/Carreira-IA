import { Injectable } from '@nestjs/common';
import { GoogleGenAI } from '@google/genai';
import { GEMINI_CONFIG } from '../../shared/config/gemini.config';
import { VALIDATION_ERRORS } from '../../shared/config/constants.config';
import { AiError, AiErrorKind } from '../../shared/errors/ai-error';
import { Logger } from '../../shared/utils/logger.util';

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

export interface GeminiRequest {
  model: string;
  prompt: string;
  /** Formato da resposta, em JSON Schema. */
  schema: unknown;
  timeoutMs: number;
}

export interface GeminiAnswer {
  /** False quando a resposta foi cortada no limite de tokens. */
  complete: boolean;
  text: string;
  inputTokens: number | null;
  outputTokens: number | null;
  thoughtTokens: number | null;
}

/** Uma chamada a um modelo. Quem escolhe o modelo é o AiRunnerService. */
@Injectable()
export class GeminiService {
  private readonly ai: GoogleGenAI;

  constructor() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error(VALIDATION_ERRORS.API_KEY_NOT_CONFIGURED);
    }
    this.ai = new GoogleGenAI({ apiKey });
  }

  async generate(request: GeminiRequest): Promise<GeminiAnswer> {
    try {
      const { status, output_text, usage } = await this.ai.interactions.create(
        {
          model: request.model,
          input: request.prompt,
          // Não deixa o currículo guardado no histórico da API.
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: request.schema,
          },
          generation_config: {
            thinking_level: 'low',
            max_output_tokens: GEMINI_CONFIG.MAX_OUTPUT_TOKENS,
          },
        },
        // Repetir é com a fila, que conta cada pedido na cota.
        { timeout_ms: request.timeoutMs, maxRetries: 0 },
      );
      return {
        complete: status === 'completed',
        text: output_text ?? '',
        inputTokens: usage?.total_input_tokens ?? null,
        outputTokens: usage?.total_output_tokens ?? null,
        thoughtTokens: usage?.total_thought_tokens ?? null,
      };
    } catch (error) {
      Logger.error('GeminiService', `Falha no ${request.model}`, error);
      throw new AiError(this.classify(error));
    }
  }

  private classify(error: any): AiErrorKind {
    const status = error?.status;
    const code = error?.error?.error?.code ?? error?.error?.code;

    if (BLOCKED_CODES.includes(code)) return 'blocked';
    if (status === 429) {
      // O limite do dia também chega como "rate limit"; só o texto diz qual é.
      const isDaily = /per day/i.test(error?.message ?? '');
      return code === 'quota_exceeded' || isDaily ? 'quota' : 'busy';
    }
    if (status === 404) return 'missing';
    if (
      status === 401 ||
      status === 403 ||
      /api.?key/i.test(error?.message ?? '')
    ) {
      return 'auth';
    }
    // Sem status: tempo esgotado ou queda de conexão.
    return !status || status >= 500 ? 'busy' : 'invalid';
  }
}
