import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { APP_CONFIG } from '../../shared/config/app.config';
import { CandidateLevelEnum } from '../../shared/config/candidates.config';
import { VALIDATION_ERRORS } from '../../shared/config/constants.config';

const emptyAsMissing = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || undefined : value;

export class CreateAnalysisDto {
  @ApiPropertyOptional({ enum: CandidateLevelEnum })
  @Transform(emptyAsMissing)
  @IsOptional()
  @IsEnum(CandidateLevelEnum, { message: VALIDATION_ERRORS.INVALID_LEVEL })
  candidateLevel?: CandidateLevelEnum;

  @ApiPropertyOptional({ maxLength: APP_CONFIG.MAX_JOB_DESCRIPTION_LENGTH })
  @Transform(emptyAsMissing)
  @IsOptional()
  @IsString()
  @MaxLength(APP_CONFIG.MAX_JOB_DESCRIPTION_LENGTH, {
    message: VALIDATION_ERRORS.JOB_TOO_LONG,
  })
  jobDescription?: string;
}

/** Só para a documentação: o arquivo chega pelo interceptor. */
export class CreateAnalysisForm extends CreateAnalysisDto {
  @ApiProperty({ type: 'string', format: 'binary' })
  file: unknown;
}
