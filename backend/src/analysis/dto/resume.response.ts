import { ApiProperty } from '@nestjs/swagger';
import {
  ItemDecision,
  QuestionKind,
  ResumeStatus,
  ResumeTemplate,
} from '@prisma/client';
import { SECTION_TYPES, SectionType } from '../../resume/resume-content';

const text = { type: String, nullable: true } as const;

class LinkResponse {
  @ApiProperty()
  label: string;

  @ApiProperty()
  url: string;
}

export class ContactResponse {
  @ApiProperty(text)
  name: string | null;

  @ApiProperty(text)
  title: string | null;

  @ApiProperty(text)
  city: string | null;

  @ApiProperty(text)
  email: string | null;

  @ApiProperty(text)
  phone: string | null;

  @ApiProperty({ type: [LinkResponse] })
  links: LinkResponse[];
}

class PieceResponse {
  @ApiProperty()
  text: string;

  @ApiProperty({
    ...text,
    description: 'Preenchido nos trechos que podem mudar.',
  })
  itemId: string | null;
}

class EntryResponse {
  @ApiProperty(text)
  org: string | null;

  @ApiProperty(text)
  role: string | null;

  @ApiProperty(text)
  period: string | null;

  @ApiProperty(text)
  detail: string | null;

  @ApiProperty({ type: [PieceResponse] })
  items: PieceResponse[];
}

class SectionResponse {
  @ApiProperty({ enum: SECTION_TYPES })
  type: SectionType;

  @ApiProperty(text)
  title: string | null;

  @ApiProperty({ type: [EntryResponse] })
  entries: EntryResponse[];
}

export class ItemResponse {
  @ApiProperty()
  id: string;

  @ApiProperty()
  originalText: string;

  @ApiProperty(text)
  suggestedText: string | null;

  @ApiProperty({
    ...text,
    description: 'Regra que recusou a sugestão da IA. A frase original fica.',
  })
  blockReason: string | null;

  @ApiProperty({ enum: ItemDecision })
  decision: ItemDecision;

  @ApiProperty(text)
  editedText: string | null;
}

class QuestionResponse {
  @ApiProperty()
  id: string;

  @ApiProperty()
  itemId: string;

  @ApiProperty({ enum: QuestionKind })
  kind: QuestionKind;

  @ApiProperty()
  text: string;

  @ApiProperty(text)
  answer: string | null;
}

export class ResumeResponse {
  @ApiProperty({ enum: ResumeStatus })
  status: ResumeStatus;

  @ApiProperty({ enum: ResumeTemplate })
  template: ResumeTemplate;

  @ApiProperty({
    type: Date,
    nullable: true,
    description: 'Preenchido quando a reescrita espera a cota da IA voltar.',
  })
  waitingUntil: Date | null;

  @ApiProperty(text)
  errorMessage: string | null;

  @ApiProperty({ type: ContactResponse })
  contact: ContactResponse;

  @ApiProperty({ type: [SectionResponse] })
  sections: SectionResponse[];

  @ApiProperty({ type: [ItemResponse] })
  items: ItemResponse[];

  @ApiProperty({ type: [QuestionResponse] })
  questions: QuestionResponse[];
}

export class RewriteResponse {
  @ApiProperty({
    enum: ResumeStatus,
    description: '`READY` quando não havia nada para reescrever.',
  })
  status: ResumeStatus;
}

export class DecideAllResponse {
  @ApiProperty()
  updated: number;
}
