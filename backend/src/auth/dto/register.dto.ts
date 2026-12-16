import {
  IsEmail,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';
import { CleanText, Lowercase } from '../../common/utils/transforms';
import { StrongPassword } from './password';

export class RegisterDto {
  @Lowercase()
  @IsEmail()
  email: string;

  @Lowercase()
  @Matches(/^[a-zA-Z0-9_]{3,20}$/, {
    message: 'username must be 3-20 letters, digits or underscores',
  })
  username: string;

  @CleanText()
  @IsString()
  @Length(1, 50)
  displayName: string;

  @IsString()
  @StrongPassword()
  password: string;

  /** Registers as an artist when given. */
  @IsOptional()
  @CleanText()
  @IsString()
  @Length(2, 60)
  artistName?: string;
}
