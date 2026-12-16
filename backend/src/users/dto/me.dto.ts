import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { CleanText } from '../../common/utils/transforms';

export class EmailPrefsDto {
  @IsOptional()
  @IsBoolean()
  newReleases?: boolean;

  @IsOptional()
  @IsBoolean()
  weeklyReport?: boolean;
}

export class UpdateMeDto {
  @IsOptional()
  @CleanText()
  @IsString()
  @Length(1, 50)
  displayName?: string;

  /** An empty string clears the bio. */
  @IsOptional()
  @CleanText()
  @IsString()
  @MaxLength(300)
  bio?: string;

  /** Merged into the stored preferences; keys left out keep their value. */
  @IsOptional()
  @ValidateNested()
  @Type(() => EmailPrefsDto)
  emailPrefs?: EmailPrefsDto;
}

export class CreateArtistProfileDto {
  @CleanText()
  @IsString()
  @Length(2, 60)
  artistName: string;
}

export class DeleteAccountDto {
  /** The current password, to confirm. */
  @IsString()
  @MaxLength(128)
  password: string;
}
