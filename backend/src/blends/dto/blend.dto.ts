import { IsBoolean, IsOptional, IsString, Length } from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination/pagination';
import { CleanText, Lowercase } from '../../common/utils/transforms';

export class CreateBlendDto {
  @IsOptional()
  @CleanText()
  @IsString()
  @Length(1, 100)
  title?: string;

  @IsOptional()
  @Lowercase()
  @IsString()
  @Length(3, 20)
  inviteUsername?: string;

  @IsOptional()
  @IsBoolean()
  createLink?: boolean;
}

export class UpdateBlendDto {
  @CleanText()
  @IsString()
  @Length(1, 100)
  title: string;
}

export class CreateBlendInviteDto {
  @IsOptional()
  @Lowercase()
  @IsString()
  @Length(3, 20)
  username?: string;

  @IsOptional()
  @IsBoolean()
  revokePrevious?: boolean;
}

export class MyBlendsQueryDto extends PaginationQueryDto {}
