import { Injectable } from '@nestjs/common';
import { PROMPT_TEMPLATES } from '../config/prompts.config';
import { LevelWeights, getWeightsForLevel } from '../config/scoring.config';
import { GEMINI_CONFIG } from '../../shared/config/gemini.config';

@Injectable()
export class PromptBuilderService {
  buildGeneralAnalysisPrompt(
    resumeText: string,
    candidateLevel?: string,
  ): string {
    return [
      this.levelContext(candidateLevel),
      PROMPT_TEMPLATES.BASE_ANALYSIS_PROMPT,
      PROMPT_TEMPLATES.LEVEL_DETECTION,
      PROMPT_TEMPLATES.HIDDEN_DATA,
      PROMPT_TEMPLATES.RESPONSE_RULES,
      `CURRÍCULO PARA ANÁLISE:\n${resumeText.slice(0, GEMINI_CONFIG.MAX_RESUME_CHARS)}`,
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  buildJobSpecificAnalysisPrompt(
    resumeText: string,
    jobDescription: string,
    candidateLevel?: string,
  ): string {
    return [
      this.levelContext(candidateLevel),
      PROMPT_TEMPLATES.JOB_MATCH_PROMPT,
      this.criteria(candidateLevel),
      PROMPT_TEMPLATES.LEVEL_DETECTION,
      PROMPT_TEMPLATES.HIDDEN_DATA,
      PROMPT_TEMPLATES.RESPONSE_RULES,
      `DESCRIÇÃO DA VAGA:\n${jobDescription}`,
      `CURRÍCULO DO CANDIDATO:\n${resumeText.slice(0, GEMINI_CONFIG.MAX_RESUME_CHARS)}`,
    ]
      .filter(Boolean)
      .join('\n\n');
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
