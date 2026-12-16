import { Type } from 'class-transformer';
import {
  Equals,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Min,
} from 'class-validator';
import { ReleaseStatus } from '@prisma/client';
import { PaginationQueryDto } from '../../common/pagination/pagination';
import { CleanText } from '../../common/utils/transforms';
import { IsDateKey } from '../../common/validators/is-date-key';

export class SubmitAlbumDto {
  /** The artist confirms they own the rights to everything in the release. */
  @Equals(true, { message: 'confirmRights must be true' })
  confirmRights: true;
}

export class ReasonDto {
  @CleanText()
  @IsString()
  @Length(10, 500)
  reason: string;
}

export class ReviewQueueQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(ReleaseStatus)
  status: ReleaseStatus = 'PENDING_REVIEW';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  genreId?: number;

  /** First Jakarta day of `submittedAt`, YYYY-MM-DD. */
  @IsOptional()
  @IsDateKey()
  from?: string;

  /** Last Jakarta day of `submittedAt` (inclusive), YYYY-MM-DD. */
  @IsOptional()
  @IsDateKey()
  to?: string;
}
