import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
} from '@nestjs/common';
import {
  AlbumSummary,
  ArtistSummary,
  TrackSummary,
} from '../catalog/catalog.mapper';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/guards/jwt-auth.guard';
import { Paginated, PaginationQueryDto } from '../common/pagination/pagination';
import { HistoryQueryDto, LikedCheckQueryDto } from './dto/library.dto';
import { HistoryItem, TopStats } from './library.mapper';
import { LibraryService } from './library.service';

@Controller('me')
export class LibraryController {
  constructor(private readonly library: LibraryService) {}

  // Declared before `likes/tracks/:trackId` so "check" is not read as a track id.
  @Get('likes/tracks/check')
  likedCheck(
    @CurrentUser() user: AuthUser,
    @Query() query: LikedCheckQueryDto,
  ): Promise<{ likedIds: string[] }> {
    return this.library.likedCheck(user, query.ids);
  }

  @Get('likes/tracks')
  likedTracks(
    @CurrentUser() user: AuthUser,
    @Query() query: PaginationQueryDto,
  ): Promise<Paginated<TrackSummary>> {
    return this.library.likedTracks(user, query);
  }

  @Put('likes/tracks/:trackId')
  @HttpCode(204)
  like(
    @CurrentUser() user: AuthUser,
    @Param('trackId', ParseUUIDPipe) trackId: string,
  ): Promise<void> {
    return this.library.likeTrack(user, trackId);
  }

  @Delete('likes/tracks/:trackId')
  @HttpCode(204)
  unlike(
    @CurrentUser() user: AuthUser,
    @Param('trackId', ParseUUIDPipe) trackId: string,
  ): Promise<void> {
    return this.library.unlikeTrack(user, trackId);
  }

  @Get('saved-albums')
  savedAlbums(
    @CurrentUser() user: AuthUser,
    @Query() query: PaginationQueryDto,
  ): Promise<Paginated<AlbumSummary>> {
    return this.library.savedAlbums(user, query);
  }

  @Put('saved-albums/:albumId')
  @HttpCode(204)
  save(
    @CurrentUser() user: AuthUser,
    @Param('albumId', ParseUUIDPipe) albumId: string,
  ): Promise<void> {
    return this.library.saveAlbum(user, albumId);
  }

  @Delete('saved-albums/:albumId')
  @HttpCode(204)
  unsave(
    @CurrentUser() user: AuthUser,
    @Param('albumId', ParseUUIDPipe) albumId: string,
  ): Promise<void> {
    return this.library.unsaveAlbum(user, albumId);
  }

  @Get('following')
  following(
    @CurrentUser() user: AuthUser,
    @Query() query: PaginationQueryDto,
  ): Promise<Paginated<ArtistSummary>> {
    return this.library.following(user, query);
  }

  @Put('following/:artistId')
  @HttpCode(204)
  follow(
    @CurrentUser() user: AuthUser,
    @Param('artistId', ParseUUIDPipe) artistId: string,
  ): Promise<void> {
    return this.library.follow(user, artistId);
  }

  @Delete('following/:artistId')
  @HttpCode(204)
  unfollow(
    @CurrentUser() user: AuthUser,
    @Param('artistId', ParseUUIDPipe) artistId: string,
  ): Promise<void> {
    return this.library.unfollow(user, artistId);
  }

  @Get('history')
  history(
    @CurrentUser() user: AuthUser,
    @Query() query: HistoryQueryDto,
  ): Promise<Paginated<HistoryItem>> {
    return this.library.history(user, query);
  }

  @Get('stats/top')
  topStats(@CurrentUser() user: AuthUser): Promise<TopStats> {
    return this.library.topStats(user);
  }
}
