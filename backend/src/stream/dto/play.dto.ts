import { IsInt, Max, Min } from 'class-validator';

export class ReportPlayDto {
  /** Seconds the client actually listened (whole seconds, 0-7200). */
  @IsInt()
  @Min(0)
  @Max(7200)
  listenedSec: number;
}
