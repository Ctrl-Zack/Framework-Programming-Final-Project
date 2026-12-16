import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { AlbumDetail, AlbumSummary } from '../catalog/catalog.mapper';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import type { AuthUser } from '../common/guards/jwt-auth.guard';
import { Paginated } from '../common/pagination/pagination';
import {
  ReasonDto,
  ReviewQueueQueryDto,
  SubmitAlbumDto,
} from './dto/release.dto';
import { ReleasesService, StatusLogEntry } from './releases.service';

@Controller()
export class ReleasesController {
  constructor(private readonly releases: ReleasesService) {}

  // ---------- owner ----------

  @Roles('ARTIST')
  @Post('albums/:id/submit')
  @HttpCode(200)
  submit(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitAlbumDto,
  ): Promise<AlbumDetail> {
    return this.releases.submit(user, id, dto.confirmRights);
  }

  @Roles('ARTIST')
  @Post('albums/:id/reopen')
  @HttpCode(200)
  reopen(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AlbumDetail> {
    return this.releases.reopen(user, id);
  }

  @Roles('ARTIST')
  @Post('albums/:id/unpublish')
  @HttpCode(200)
  unpublish(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AlbumDetail> {
    return this.releases.unpublish(user, id);
  }

  @Roles('ARTIST', 'ADMIN')
  @Get('albums/:id/status-log')
  statusLog(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<StatusLogEntry[]> {
    return this.releases.statusLog(user, id);
  }

  // ---------- admin review ----------

  @Roles('ADMIN')
  @Get('admin/releases')
  queue(@Query() query: ReviewQueueQueryDto): Promise<Paginated<AlbumSummary>> {
    return this.releases.reviewQueue(query);
  }

  @Roles('ADMIN')
  @Post('admin/releases/:id/approve')
  @HttpCode(200)
  approve(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AlbumDetail> {
    return this.releases.approve(admin, id);
  }

  @Roles('ADMIN')
  @Post('admin/releases/:id/reject')
  @HttpCode(200)
  reject(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReasonDto,
  ): Promise<AlbumDetail> {
    return this.releases.reject(admin, id, dto.reason);
  }

  @Roles('ADMIN')
  @Post('admin/releases/:id/takedown')
  @HttpCode(200)
  takedown(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReasonDto,
  ): Promise<AlbumDetail> {
    return this.releases.takedown(admin, id, dto.reason);
  }
}
