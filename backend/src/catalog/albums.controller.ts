import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiFile } from '../common/decorators/api-file.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { LIMITS } from '../common/files/detect-file-type';
import type { AuthUser } from '../common/guards/jwt-auth.guard';
import { Paginated } from '../common/pagination/pagination';
import { AlbumsService } from './albums.service';
import { AlbumDetail, AlbumSummary } from './catalog.mapper';
import {
  CreateAlbumDto,
  MyAlbumsQueryDto,
  UpdateAlbumDto,
} from './dto/album.dto';
import { requireFile, UploadedFileLike } from './upload-utils';

@Controller()
export class AlbumsController {
  constructor(private readonly albums: AlbumsService) {}

  @Roles('ARTIST')
  @Get('me/albums')
  listMine(
    @CurrentUser() user: AuthUser,
    @Query() query: MyAlbumsQueryDto,
  ): Promise<Paginated<AlbumSummary>> {
    return this.albums.listMine(user, query);
  }

  @Roles('ARTIST')
  @Post('albums')
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateAlbumDto,
  ): Promise<AlbumDetail> {
    return this.albums.create(user, dto);
  }

  @Public()
  @Get('albums/:id')
  get(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() viewer: AuthUser | undefined,
  ): Promise<AlbumDetail> {
    return this.albums.getDetail(id, viewer);
  }

  @Roles('ARTIST')
  @Patch('albums/:id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAlbumDto,
  ): Promise<AlbumDetail> {
    return this.albums.update(user, id, dto);
  }

  @Roles('ARTIST')
  @Delete('albums/:id')
  @HttpCode(204)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.albums.remove(user, id);
  }

  @Roles('ARTIST')
  @Post('albums/:id/cover')
  @ApiFile('file')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: LIMITS.cover } }),
  )
  uploadCover(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: UploadedFileLike | undefined,
  ): Promise<AlbumDetail> {
    return this.albums.uploadCover(user, id, requireFile(file));
  }
}
