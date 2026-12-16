import { Controller, Get, Query } from '@nestjs/common';
import { ReleaseStatus } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import type { AuthUser } from '../common/guards/jwt-auth.guard';
import {
  Alert,
  AnalyticsSummary,
  DayValue,
  TopTrack,
} from './analytics.mapper';
import { AnalyticsService } from './analytics.service';
import {
  ArtistScopeDto,
  RangeQueryDto,
  SummaryQueryDto,
  TopTracksQueryDto,
} from './dto/analytics.dto';

/** Artists see their own numbers; admins pass `?artistId=`. Listeners get 403 from the role guard. */
@Roles('ARTIST', 'ADMIN')
@Controller('artist/analytics')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get('summary')
  async summary(
    @CurrentUser() user: AuthUser,
    @Query() q: SummaryQueryDto,
  ): Promise<AnalyticsSummary> {
    return this.analytics.summary(
      await this.analytics.resolveArtist(user, q.artistId),
      q.period,
    );
  }

  @Get('plays')
  async plays(
    @CurrentUser() user: AuthUser,
    @Query() q: RangeQueryDto,
  ): Promise<DayValue[]> {
    return this.analytics.plays(
      await this.analytics.resolveArtist(user, q.artistId),
      q,
    );
  }

  @Get('top-tracks')
  async topTracks(
    @CurrentUser() user: AuthUser,
    @Query() q: TopTracksQueryDto,
  ): Promise<TopTrack[]> {
    return this.analytics.topTracks(
      await this.analytics.resolveArtist(user, q.artistId),
      q,
      q.limit,
    );
  }

  @Get('followers')
  async followers(
    @CurrentUser() user: AuthUser,
    @Query() q: RangeQueryDto,
  ): Promise<DayValue[]> {
    return this.analytics.followers(
      await this.analytics.resolveArtist(user, q.artistId),
      q,
    );
  }

  @Get('status-breakdown')
  async statusBreakdown(
    @CurrentUser() user: AuthUser,
    @Query() q: ArtistScopeDto,
  ): Promise<Record<ReleaseStatus, number>> {
    return this.analytics.statusBreakdown(
      await this.analytics.resolveArtist(user, q.artistId),
    );
  }

  @Get('alerts')
  async alerts(
    @CurrentUser() user: AuthUser,
    @Query() q: ArtistScopeDto,
  ): Promise<Alert[]> {
    return this.analytics.alerts(
      await this.analytics.resolveArtist(user, q.artistId),
    );
  }
}
