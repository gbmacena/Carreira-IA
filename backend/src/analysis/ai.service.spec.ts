import { Test, TestingModule } from '@nestjs/testing';
import { AIService } from './ai.service';
import { PromptBuilderService } from './services/prompt-builder.service';
import { ScoreCalculationService } from './services/score-calculation.service';
import { GeminiService } from './services/gemini.service';

describe('AIService', () => {
  let service: AIService;
  let promptBuilderService: jest.Mocked<PromptBuilderService>;
  let scoreCalculationService: jest.Mocked<ScoreCalculationService>;
  let geminiService: jest.Mocked<GeminiService>;

  beforeEach(async () => {
    const mockPromptBuilder = {
      buildGeneralAnalysisPrompt: jest.fn(),
      buildJobSpecificAnalysisPrompt: jest.fn(),
    };
    const mockScoreCalculation = {
      calculateOverallScore: jest.fn(),
    };
    const mockGemini = {
      analyze: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AIService,
        {
          provide: PromptBuilderService,
          useValue: mockPromptBuilder,
        },
        {
          provide: ScoreCalculationService,
          useValue: mockScoreCalculation,
        },
        {
          provide: GeminiService,
          useValue: mockGemini,
        },
      ],
    }).compile();

    service = module.get<AIService>(AIService);
    promptBuilderService = module.get(PromptBuilderService);
    scoreCalculationService = module.get(ScoreCalculationService);
    geminiService = module.get(GeminiService);
  });

  it('deve estar definido', () => {
    expect(service).toBeDefined();
  });

  describe('analyzeResume', () => {
    it('deve analisar currículo sem descrição de vaga', async () => {
      promptBuilderService.buildGeneralAnalysisPrompt.mockReturnValue('prompt');
      geminiService.analyze.mockResolvedValue({
        scores: {},
        overallScore: 0,
      } as any);
      scoreCalculationService.calculateOverallScore.mockReturnValue(85);

      const result = await service.analyzeResume('texto do currículo');

      expect(result.overallScore).toBe(85);
      expect(
        promptBuilderService.buildGeneralAnalysisPrompt,
      ).toHaveBeenCalled();
      expect(geminiService.analyze).toHaveBeenCalledWith('prompt');
      expect(scoreCalculationService.calculateOverallScore).toHaveBeenCalled();
    });

    it('deve analisar currículo com descrição de vaga', async () => {
      promptBuilderService.buildJobSpecificAnalysisPrompt.mockReturnValue(
        'prompt',
      );
      geminiService.analyze.mockResolvedValue({
        scores: {},
        overallScore: 0,
        atsScore: 60,
        jobMatch: { adherencePercentage: 40 },
      } as any);
      scoreCalculationService.calculateOverallScore.mockReturnValue(85);

      const result = await service.analyzeResume(
        'texto do currículo',
        'JUNIOR',
        'job desc',
      );

      expect(result.overallScore).toBe(85);
      expect(
        promptBuilderService.buildJobSpecificAnalysisPrompt,
      ).toHaveBeenCalled();
    });
  });
});
