import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
  Min,
} from 'class-validator';
import { CleanText } from '../../common/utils/transforms';
import { MAX_LRC_CHARS } from '../lyrics-lrc';

/** Multipart fields are strings, so "true"/"false" are converted explicitly (never implicit conversion). */
const MultipartBoolean = () =>
  Transform(
    ({ value }: { value: unknown }) => value === true || value === 'true',
  );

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
