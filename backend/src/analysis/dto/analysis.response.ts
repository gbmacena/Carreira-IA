import { ApiProperty } from '@nestjs/swagger';
import { AnalysisStatus, ResumeStatus } from '@prisma/client';
import { CandidateLevelEnum } from '../../shared/config/candidates.config';

const nullable = { nullable: true } as const;
const textList = { type: [String], nullable: true } as const;

export class CreatedAnalysis {
  @ApiProperty()
  id: string;

  @ApiProperty({ enum: AnalysisStatus })
  status: AnalysisStatus;

  @ApiProperty()
  createdAt: Date;
}

class AnalysisBase extends CreatedAnalysis {
  @ApiProperty()
  fileName: string;

  @ApiProperty({ type: Date, ...nullable })
  completedAt: Date | null;

  @ApiProperty({ enum: CandidateLevelEnum, ...nullable })
  estimatedLevel: string | null;

  @ApiProperty({ type: String, ...nullable })
  errorMessage: string | null;

  @ApiProperty({
    type: Date,
    ...nullable,
    description: 'Preenchido enquanto a análise espera a cota da IA.',
  })
  waitingUntil: Date | null;
}

/** Na lista, `waitingUntil` vale também para o currículo novo. */
export class AnalysisSummary extends AnalysisBase {
  @ApiProperty({ enum: ResumeStatus, ...nullable })
  resumeStatus: ResumeStatus | null;
}

class ScoresResponse {
  @ApiProperty()
  formatacao: number;

  @ApiProperty()
  clareza: number;

  @ApiProperty()
  experiencia: number;

  @ApiProperty()
  habilidades: number;

  @ApiProperty()
  impacto: number;
}

class SectionFeedbackResponse {
  @ApiProperty()
  resumoProfissional: string;

  @ApiProperty()
  experiencias: string;

  @ApiProperty()
  habilidades: string;

  @ApiProperty()
  organizacaoGeral: string;
}

class JobMatchResponse {
  @ApiProperty()
  adherencePercentage: number;

  @ApiProperty({ type: [String] })
  mainGaps: string[];

  @ApiProperty({ type: [String] })
  missingKeywords: string[];

  @ApiProperty({ type: [String] })
  suggestions: string[];
}

class ResumeSummary {
  @ApiProperty({ enum: ResumeStatus })
  status: ResumeStatus;
}

/** Análise antiga pode ter vindo da IA com listas fora do formato. */
export class AnalysisDetail extends AnalysisBase {
  @ApiProperty({ enum: CandidateLevelEnum, ...nullable })
  candidateLevel: string | null;

  @ApiProperty({ type: Number, ...nullable })
  overallScore: number | null;

  @ApiProperty({ type: Number, ...nullable })
  atsScore: number | null;

  @ApiProperty({ type: ScoresResponse, ...nullable })
  scores: unknown;

  @ApiProperty({ type: String, ...nullable })
  generalSummary: string | null;

  @ApiProperty(textList)
  strengths: unknown;

  @ApiProperty(textList)
  weaknesses: unknown;

  @ApiProperty(textList)
  suggestions: unknown;

  @ApiProperty({ type: SectionFeedbackResponse, ...nullable })
  sectionFeedback: unknown;

  @ApiProperty({ type: JobMatchResponse, ...nullable })
  jobMatch: unknown;

  @ApiProperty({ type: ResumeSummary, ...nullable })
  resume: ResumeSummary | null;
}
