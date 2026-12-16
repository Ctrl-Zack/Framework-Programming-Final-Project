import { Controller, Get, Param } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import type { AuthUser } from '../common/guards/jwt-auth.guard';
import { ArtistDetail, Genre } from './catalog.mapper';
import { ArtistsService } from './artists.service';

@Controller()
export class ArtistsController {
  constructor(private readonly artists: ArtistsService) {}

  @Public()
  @Get('genres')
  genres(): Promise<Genre[]> {
    return this.artists.genres();
  }

  @Public()
  @Get('artists/:slug')
  bySlug(
    @Param('slug') slug: string,
    @CurrentUser() viewer: AuthUser | undefined,
  ): Promise<ArtistDetail> {
    return this.artists.bySlug(slug, viewer);
  }
}
