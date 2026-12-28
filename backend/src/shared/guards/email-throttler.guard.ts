import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/** Ritmo por conta: trocar de IP não dá mais tentativas de senha. */
@Injectable()
export class EmailThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(request: Record<string, any>): Promise<string> {
    return `conta:${String(request.body?.email).trim().toLowerCase()}`;
  }
}
