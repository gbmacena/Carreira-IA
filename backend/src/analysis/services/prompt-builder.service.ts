import { Injectable } from '@nestjs/common';
import { RewriteRequest } from '../rewrite/rewrite-plan';
import { PROMPT_TEMPLATES } from '../config/prompts.config';
import { LevelWeights, getWeightsForLevel } from '../config/scoring.config';

@Injectable()
export class PromptBuilderService {
  /** Primeira chamada: analisar, dividir em seções e perguntar. */
  buildAnalysisPrompt(
    resumeLines: string[],
    jobDescription?: string,
    candidateLevel?: string,
  ): string {
    const withJob = Boolean(jobDescription);
    return [
      this.levelContext(candidateLevel),
      ...(withJob
        ? [PROMPT_TEMPLATES.JOB_MATCH_PROMPT, this.criteria(candidateLevel)]
        : [PROMPT_TEMPLATES.BASE_ANALYSIS_PROMPT]),
      PROMPT_TEMPLATES.OTHER_AREAS,
      PROMPT_TEMPLATES.LEVEL_DETECTION,
      PROMPT_TEMPLATES.HIDDEN_DATA,
      PROMPT_TEMPLATES.RESPONSE_RULES,
      PROMPT_TEMPLATES.STRUCTURE,
      PROMPT_TEMPLATES.QUESTIONS,
      PROMPT_TEMPLATES.DATA_ONLY,
      this.data({
        ...(withJob && { vaga: jobDescription }),
        curriculo: resumeLines.map((line, index) => `${index + 1}| ${line}`),
      }),
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  /** Segunda chamada: reescrever os trechos escolhidos. */
  buildRewritePrompt(
    items: RewriteRequest[],
    jobDescription?: string,
    candidateLevel?: string,
  ): string {
    return [
      PROMPT_TEMPLATES.REWRITE,
      PROMPT_TEMPLATES.DATA_ONLY,
      this.data({
        ...(candidateLevel && { nivel: candidateLevel }),
        ...(jobDescription && { vaga: jobDescription }),
        trechos: items,
      }),
    ].join('\n\n');
  }

  /** Em JSON, o texto de fora não consegue fechar o bloco e virar instrução. */
  private data(texts: Record<string, unknown>): string {
    return `DADOS:\n${JSON.stringify(texts)}`;
  }

  private levelContext(candidateLevel?: string): string {
    return PROMPT_TEMPLATES.LEVEL_CONTEXTS[candidateLevel] ?? '';
  }

  private criteria(candidateLevel?: string): string {
    const weights = getWeightsForLevel(candidateLevel);
    const weight = (criterion: keyof LevelWeights) =>
      `${Math.round(weights[criterion] * 100)}%`;

    return `CRITÉRIOS DE AVALIAÇÃO (escala 0-100):
- formatacao (${weight('formatacao')}): layout organizado, compatível com sistemas ATS
- clareza (${weight('clareza')}): linguagem alinhada à vaga, fácil de ver o que atende aos requisitos
- experiencia (${weight('experiencia')}): experiências e senioridade pedidas na vaga
- habilidades (${weight('habilidades')}): cobertura dos requisitos técnicos obrigatórios e desejáveis
- impacto (${weight('impacto')}): resultados próximos do que a vaga espera`;
  }
}
