import { AlbumType } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination/pagination';

export const SEARCH_TYPES = [
  'all',
  'tracks',
  'albums',
  'artists',
  'playlists',
] as const;
export type SearchType = (typeof SEARCH_TYPES)[number];

/** `?explicit=true|false`; anything else stays as-is so @IsBoolean rejects it. */
const QueryBoolean = () =>
  Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  );

export class SearchQueryDto extends PaginationQueryDto {
  /** Free text; an empty value means "no text filter". */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsString()
  @Length(1, 100)
  q?: string;

  @IsOptional()
  @IsIn(SEARCH_TYPES)
  type: SearchType = 'all';

  /** Repeat the key for several genres: `?genreId=1&genreId=3`. */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === undefined
      ? undefined
      : ([] as unknown[]).concat(value).map(Number),
  )
  @IsInt({ each: true })
  genreId?: number[];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1900)
  yearFrom?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1900)
  yearTo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(7200)
  minDuration?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(7200)
  maxDuration?: number;

  /** true: only explicit tracks; false: only non-explicit; absent: all. */
  @IsOptional()
  @QueryBoolean()
  @IsBoolean()
  explicit?: boolean;

  @IsOptional()
  @IsEnum(AlbumType)
  albumType?: AlbumType;

  /** Checked per type in the service (tracks: popularity|newest|title|duration, ...). */
  @IsOptional()
  @IsString()
  sort?: string;

  @IsOptional()
  @IsIn(['asc', 'desc'])
  order?: 'asc' | 'desc';
}

export class TrendingQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit: number = 20;
}

export class SuggestQueryDto {
  /** What the user has typed so far; suggestions start at 2 characters. */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(2, 100)
  q!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  limit: number = 8;
}
