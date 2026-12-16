import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Lowercase } from '../../common/utils/transforms';
import { StrongPassword } from './password';

export class VerifyEmailDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  token: string;
}

export class ForgotPasswordDto {
  @Lowercase()
  @IsEmail()
  email: string;
}

export class ResetPasswordDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  token: string;

  @IsString()
  @StrongPassword()
  password: string;
}
