import { ReportReason, ReportStatus, ReportTarget, Role } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination/pagination';
import { CleanText } from '../../common/utils/transforms';

export class CreateReportDto {
  @IsEnum(ReportTarget)
  targetType: ReportTarget;

  @IsUUID()
  targetId: string;

  @IsEnum(ReportReason)
  reason: ReportReason;

  @IsOptional()
  @CleanText()
  @IsString()
  @MaxLength(1000)
  details?: string;
}

export class ReportQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(ReportStatus)
  status?: ReportStatus;

  @IsOptional()
  @IsEnum(ReportReason)
  reason?: ReportReason;
}

export class ResolveReportDto {
  @IsIn(['DISMISSED', 'ACTION_TAKEN'])
  status: 'DISMISSED' | 'ACTION_TAKEN';

  @IsOptional()
  @CleanText()
  @IsString()
  @Length(1, 500)
  note?: string;
}

/** `?suspended=true|false`; anything else stays as-is so @IsBoolean rejects it. */
const QueryBoolean = () =>
  Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  );

export class AdminUsersQueryDto extends PaginationQueryDto {
  /** Part of a username or email, case-insensitive. */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @IsOptional()
  @QueryBoolean()
  @IsBoolean()
  suspended?: boolean;
}

export class SuspendUserDto {
  @IsBoolean()
  suspended: boolean;
}
