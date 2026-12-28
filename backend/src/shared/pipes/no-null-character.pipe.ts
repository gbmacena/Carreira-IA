import {
  ArgumentMetadata,
  BadRequestException,
  Injectable,
  PipeTransform,
} from '@nestjs/common';
import { VALIDATION_ERRORS } from '../config/constants.config';

const NULL = String.fromCharCode(0);

function hasNull(value: unknown): boolean {
  if (typeof value === 'string') return value.includes(NULL);
  if (typeof value !== 'object' || value === null) return false;
  return Object.values(value).some(hasNull);
}

/** O Postgres não guarda o caractere nulo: sem isto, qualquer rota daria 500. */
@Injectable()
export class NoNullCharacterPipe implements PipeTransform {
  transform(value: unknown, { type }: ArgumentMetadata) {
    // Arquivo e pessoa logada chegam como "custom" e não vêm do texto do pedido.
    if (type !== 'custom' && hasNull(value)) {
      throw new BadRequestException(VALIDATION_ERRORS.INVALID_CHARACTER);
    }
    return value;
  }
}
