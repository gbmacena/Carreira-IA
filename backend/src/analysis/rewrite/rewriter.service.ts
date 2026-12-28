import { Injectable } from '@nestjs/common';
import {
  checkStrong,
  findInvention,
  GuardRule,
} from '../../resume/facts/guard';
import { fixCapitals } from '../../resume/facts/spelling';
import { AiError } from '../../shared/errors/ai-error';
import { Logger } from '../../shared/utils/logger.util';
import { REWRITE_VERSION } from '../config/prompts.config';
import { REWRITE_SCHEMA } from '../config/response.config';
import { AiRunnerService } from '../services/ai-runner.service';
import { PromptBuilderService } from '../services/prompt-builder.service';
import { PlannedItem, planRewrite, ResumeToRewrite } from './rewrite-plan';

export interface Suggestion {
  itemId: string;
  /** Null quando a frase original já estava boa ou a sugestão foi recusada. */
  text: string | null;
  strong: string[];
  blockReason: GuardRule | null;
}

@Injectable()
export class RewriterService {
  constructor(
    private readonly runner: AiRunnerService,
    private readonly prompts: PromptBuilderService,
  ) {}

  async rewrite(resume: ResumeToRewrite): Promise<Suggestion[]> {
    const { analysisId, analysis } = resume;
    const planned = planRewrite(resume);
    if (!planned.length) return [];

    return this.runner.run({
      step: 'rewrite',
      analysisId,
      userId: analysis.userId,
      promptVersion: REWRITE_VERSION,
      prompt: this.prompts.buildRewritePrompt(
        planned.map(({ request }) => request),
        analysis.jobDescription,
        analysis.candidateLevel,
      ),
      schema: REWRITE_SCHEMA,
      parse: (text) => this.parse(text, planned),
    });
  }

  private parse(text: string, planned: PlannedItem[]): Suggestion[] {
    let answers: unknown;
    try {
      answers = JSON.parse(text)?.items;
    } catch {
      throw new AiError('invalid');
    }
    if (!Array.isArray(answers)) throw new AiError('invalid');

    const suggestions = planned.flatMap((item) => {
      const answer = answers.find((other) => other?.id === item.request.id);
      return typeof answer?.text === 'string' && answer.text.trim()
        ? [this.check(item, answer)]
        : [];
    });
    if (!suggestions.length) throw new AiError('invalid');
    return suggestions;
  }

  private check(
    { itemId, source }: PlannedItem,
    answer: { text: string; strong?: unknown },
  ): Suggestion {
    const text = fixCapitals(answer.text.replace(/\s+/g, ' ').trim());
    const kept: Suggestion = {
      itemId,
      text: null,
      strong: [],
      blockReason: null,
    };
    if (text === source.original) return kept;

    const blockReason = findInvention(text, source);
    if (blockReason) {
      Logger.warn('RewriterService', `Sugestão recusada: ${blockReason}`);
      return { ...kept, blockReason };
    }
    return { ...kept, text, strong: checkStrong(text, answer.strong) };
  }
}
