import { PartialType } from '@nestjs/swagger';
import { CollabRole, Visibility } from '@prisma/client';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination/pagination';
import { CleanText, Lowercase } from '../../common/utils/transforms';

export class CreatePlaylistDto {
  @CleanText()
  @IsString()
  @Length(1, 100)
  title: string;

  @IsOptional()
  @CleanText()
  @IsString()
  @MaxLength(500)
  description?: string;

  /** Default PRIVATE. PUBLIC needs a verified email. */
  @IsOptional()
  @IsEnum(Visibility)
  visibility?: Visibility;

  @IsOptional()
  @Matches(/^#[0-9A-Fa-f]{6}$/, {
    message: 'cassetteColor must be a hex colour like #2E86AB',
  })
  cassetteColor?: string;

  @IsOptional()
  @IsBoolean()
  allowDuplicates?: boolean;
}

export class UpdatePlaylistDto extends PartialType(CreatePlaylistDto) {}

export class AddTrackDto {
  @IsUUID()
  trackId: string;
}

/** The complete new order: every current entry id exactly once. */
export class ReorderDto {
  @IsArray()
  @ArrayMaxSize(500)
  @IsUUID('all', { each: true })
  entryIds: string[];
}

export class InviteDto {
  @Lowercase()
  @IsString()
  @Length(3, 20)
  username: string;

  @IsEnum(CollabRole)
  role: CollabRole;
}

export class CollaboratorRoleDto {
  @IsEnum(CollabRole)
  role: CollabRole;
}

export class MyPlaylistsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(['owned', 'shared', 'all'])
  scope: 'owned' | 'shared' | 'all' = 'all';
}
