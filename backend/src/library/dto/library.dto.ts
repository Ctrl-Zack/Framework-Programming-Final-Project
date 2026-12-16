import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsUUID,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination/pagination';
import { IsDateKey } from '../../common/validators/is-date-key';

export class LikedCheckQueryDto {
  /** `?ids=a,b,c`: up to 100 track UUIDs. */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.split(',').map((s) => s.trim()) : value,
  )
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsUUID('all', { each: true })
  ids: string[];
}

export class HistoryQueryDto extends PaginationQueryDto {
  /** Jakarta day, inclusive (YYYY-MM-DD). */
  @IsOptional()
  @IsDateKey()
  from?: string;

  @IsOptional()
  @IsDateKey()
  to?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  genreId?: number;
}
