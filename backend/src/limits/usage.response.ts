import { ApiProperty } from '@nestjs/swagger';

export class UsageResponse {
  @ApiProperty({ description: 'Currículos que ainda cabem hoje.', example: 2 })
  resumesLeft: number;

  @ApiProperty({ example: 3 })
  resumesPerDay: number;

  @ApiProperty({ description: 'Quando a contagem recomeça.' })
  resetsAt: Date;
}
