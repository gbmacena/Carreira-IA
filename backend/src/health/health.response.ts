import { ApiProperty } from '@nestjs/swagger';

const SERVICE_STATUS = ['ok', 'down'];

class HealthChecks {
  @ApiProperty({ enum: SERVICE_STATUS })
  database: 'ok' | 'down';

  @ApiProperty({ enum: SERVICE_STATUS })
  redis: 'ok' | 'down';
}

export class HealthResponse {
  @ApiProperty({ enum: ['ok', 'error'] })
  status: 'ok' | 'error';

  @ApiProperty({ format: 'date-time' })
  timestamp: string;

  @ApiProperty({ example: 'Resume Analysis API' })
  service: string;

  @ApiProperty()
  checks: HealthChecks;
}
