import { PartialType } from '@nestjs/swagger';
import { AlbumType, CassetteStyle, ReleaseStatus } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination/pagination';
import { CleanText } from '../../common/utils/transforms';
import { IsDateKey } from '../../common/validators/is-date-key';

export class CreateAlbumDto {
  @CleanText()
  @IsString()
  @Length(1, 120)
  title: string;

  @IsEnum(AlbumType)
  type: AlbumType;

  @IsInt()
  @Min(1)
  genreId: number;

  /** YYYY-MM-DD */
  @IsDateKey()
  releaseDate: string;

  @IsOptional()
  @CleanText()
  @IsString()
  @MaxLength(2000)
  description?: string;

  /** Hex colour `#RRGGBB`; stored uppercase. Default depends on the album type. */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.toUpperCase() : value,
  )
  @Matches(/^#[0-9A-Fa-f]{6}$/, {
    message: 'cassetteColor must be a hex colour like #E4572E',
  })
  cassetteColor?: string;

  @IsOptional()
  @IsEnum(CassetteStyle)
  cassetteStyle?: CassetteStyle;
}

export class UpdateAlbumDto extends PartialType(CreateAlbumDto) {}

export class MyAlbumsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(ReleaseStatus)
  status?: ReleaseStatus;
}
