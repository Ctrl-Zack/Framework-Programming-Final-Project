import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { CleanText } from '../../common/utils/transforms';
import { MAX_LRC_CHARS } from '../lyrics-lrc';

export const PEAK_COUNT = 100;

/** Multipart fields are strings, so "true"/"false" are converted explicitly (never implicit conversion). */
const MultipartBoolean = () =>
  Transform(
    ({ value }: { value: unknown }) => value === true || value === 'true',
  );

/** Parses a JSON array string from multipart/form-data; invalid JSON yields a sentinel so @IsArray returns 400. */
const MultipartJson = () =>
  Transform(({ value }: { value: unknown }) => {
    if (value === undefined || value === null || value === '') return undefined;
    if (typeof value !== 'string') return value;
    try {
      return JSON.parse(value) as unknown;
    } catch {
      return Symbol('invalid-json');
    }
  });

/** Text fields sent with the audio file in `POST /albums/:id/tracks` (multipart/form-data). */
export class CreateTrackDto {
  @CleanText()
  @IsString()
  @Length(1, 120)
  title: string;

  @IsOptional()
  @MultipartBoolean()
  @IsBoolean()
  explicit?: boolean;

  @IsOptional()
  @CleanText()
  @IsString()
  @MaxLength(10_000)
  lyrics?: string;

  /** LRC text parsed and validated against the uploaded audio duration. */
  @IsOptional()
  @CleanText()
  @IsString()
  @MaxLength(MAX_LRC_CHARS)
  syncedLyricsLrc?: string;

  /** 100 normalized integers (0..100) computed in the browser at upload. */
  @IsOptional()
  @MultipartJson()
  @IsArray()
  @ArrayMinSize(PEAK_COUNT)
  @ArrayMaxSize(PEAK_COUNT)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(100, { each: true })
  peaks?: number[];
}

export class ReplaceAudioDto {
  /** 100 normalized integers (0..100); omitting clears stored peaks. */
  @IsOptional()
  @MultipartJson()
  @IsArray()
  @ArrayMinSize(PEAK_COUNT)
  @ArrayMaxSize(PEAK_COUNT)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(100, { each: true })
  peaks?: number[];
}

export class BulkTracksDto {
  /** Optional JSON array matching uploaded files: each entry is `number[100]` (0..100) or `null`. */
  @IsOptional()
  @MultipartJson()
  @IsArray()
  peaksList?: unknown[];
}

export class UpdateTrackDto {
  @IsOptional()
  @CleanText()
  @IsString()
  @Length(1, 120)
  title?: string;

  @IsOptional()
  @IsBoolean()
  explicit?: boolean;

  @IsOptional()
  @CleanText()
  @IsString()
  @MaxLength(10_000)
  lyrics?: string;

  /** LRC text parsed and validated against the track duration; "" clears syncedLyrics. */
  @IsOptional()
  @CleanText()
  @IsString()
  @MaxLength(MAX_LRC_CHARS)
  syncedLyricsLrc?: string;

  /** Only while the album is DRAFT. A number already used on the album -> 409. */
  @IsOptional()
  @IsInt()
  @Min(1)
  trackNumber?: number;

  /** Artist profile ids; replaces the current set. Max 5, not the album's own artist. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  featuredArtistIds?: string[];
}

export class TrackVisibilityDto {
  @IsBoolean()
  hidden: boolean;
}
