import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { IsDateKey } from '../../common/validators/is-date-key';

/** Admins must name the artist; artists may only name themselves. */
export class ArtistScopeDto {
  @IsOptional()
  @IsUUID()
  artistId?: string;
}

export class SummaryQueryDto extends ArtistScopeDto {
  @IsOptional()
  @IsIn(['day', 'week', 'month'])
  period: 'day' | 'week' | 'month' = 'week';
}

/** Jakarta days, inclusive; default the last 30 days; at most 366 days. */
export class RangeQueryDto extends ArtistScopeDto {
  @IsOptional()
  @IsDateKey()
  from?: string;

  @IsOptional()
  @IsDateKey()
  to?: string;
}

export class TopTracksQueryDto extends RangeQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit: number = 10;
}
