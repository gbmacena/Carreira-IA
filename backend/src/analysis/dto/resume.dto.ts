import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ResumeTemplate } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  Equals,
  IsArray,
  IsEmail,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { MAX_QUESTIONS } from '../../resume/structure/questions';

export const MAX_ANSWER = 300;
export const MAX_PHRASE = 600;
const MAX_LINKS = 8;

// Caractere de controle e emoji pela metade derrubariam a gravação no banco.
const tidy = ({ value }: { value: unknown }) =>
  typeof value === 'string'
    ? value.replace(/[\s\p{Cc}\p{Cs}]+/gu, ' ').trim()
    : value;
const emptyAsNull = ({ value }: { value: unknown }) =>
  tidy({ value }) || (value === undefined ? undefined : null);
const tooLong = (field: string, max: number) => ({
  message: `${field} passa de ${max} caracteres.`,
});

export class AnswerDto {
  @ApiProperty()
  @IsUUID()
  questionId: string;

  @ApiProperty({ maxLength: MAX_ANSWER, description: 'Vazio pula a pergunta.' })
  @Transform(tidy)
  @IsString()
  @MaxLength(MAX_ANSWER, tooLong('Uma resposta', MAX_ANSWER))
  text: string;
}

export class RewriteDto {
  @ApiProperty({ type: [AnswerDto] })
  @IsArray()
  @ArrayMaxSize(MAX_QUESTIONS)
  @ValidateNested({ each: true })
  @Type(() => AnswerDto)
  answers: AnswerDto[];
}

const DECISIONS = ['ACCEPTED', 'REJECTED', 'EDITED'] as const;

export class DecideItemDto {
  @ApiProperty({ enum: DECISIONS })
  @IsIn(DECISIONS)
  decision: (typeof DECISIONS)[number];

  @ApiPropertyOptional({
    maxLength: MAX_PHRASE,
    description: 'Obrigatório com `EDITED`.',
  })
  @ValidateIf(({ decision }) => decision === 'EDITED')
  @Transform(tidy)
  @IsString()
  @IsNotEmpty({ message: 'Escreva a frase antes de salvar.' })
  @MaxLength(MAX_PHRASE, tooLong('A frase', MAX_PHRASE))
  editedText?: string;
}

export class DecideAllDto {
  @ApiProperty({ enum: ['ACCEPTED'] })
  @Equals('ACCEPTED')
  decision: 'ACCEPTED';
}

export class LinkDto {
  @ApiProperty({ maxLength: 60 })
  @Transform(tidy)
  @IsString()
  @IsNotEmpty({ message: 'Dê um nome para cada link.' })
  @MaxLength(60, tooLong('O nome do link', 60))
  label: string;

  @ApiProperty({ maxLength: 300 })
  @Transform(tidy)
  @IsUrl(
    { protocols: ['http', 'https'], require_protocol: true },
    { message: 'O endereço do link precisa começar com https://' },
  )
  @MaxLength(300, tooLong('O endereço do link', 300))
  url: string;
}

const Line = (field: string, max: number) => (target: object, key: string) => {
  ApiPropertyOptional({ type: String, nullable: true, maxLength: max })(
    target,
    key,
  );
  Transform(emptyAsNull)(target, key);
  IsOptional()(target, key);
  IsString()(target, key);
  MaxLength(max, tooLong(field, max))(target, key);
};

/** Só muda o que vier. Texto vazio tira o dado do currículo. */
export class ContactDto {
  @Line('O nome', 100)
  name?: string | null;

  @Line('O título', 120)
  title?: string | null;

  @Line('A cidade', 80)
  city?: string | null;

  @Line('O e-mail', 120)
  @IsEmail({}, { message: 'E-mail inválido.' })
  email?: string | null;

  @Line('O telefone', 40)
  phone?: string | null;

  @ApiPropertyOptional({ type: [LinkDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_LINKS, { message: `Use até ${MAX_LINKS} links.` })
  @ValidateNested({ each: true })
  @Type(() => LinkDto)
  links?: LinkDto[];
}

export class UpdateResumeDto {
  @ApiPropertyOptional({ type: ContactDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => ContactDto)
  contact?: ContactDto;

  @ApiPropertyOptional({ enum: ResumeTemplate })
  @IsOptional()
  @IsEnum(ResumeTemplate, { message: 'Visual desconhecido.' })
  template?: ResumeTemplate;
}

export class PdfQueryDto {
  @ApiPropertyOptional({
    enum: ResumeTemplate,
    description: 'Sem ele, vale o visual salvo.',
  })
  @IsOptional()
  @IsEnum(ResumeTemplate, { message: 'Visual desconhecido.' })
  template?: ResumeTemplate;
}
