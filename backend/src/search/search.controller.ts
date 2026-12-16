import { Controller, Get, Query } from '@nestjs/common';
import { AlbumSummary, TrackSummary } from '../catalog/catalog.mapper';
import { Public } from '../common/decorators/public.decorator';
import { Paginated, PaginationQueryDto } from '../common/pagination/pagination';
import { SearchQueryDto, TrendingQueryDto } from './dto/search.dto';
import { SearchService } from './search.service';

@Controller()
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  /** `type=all` returns `{ tracks, albums, artists, playlists }` (top 5 each); other types a paginated list. */
  @Public()
  @Get('search')
  search(@Query() query: SearchQueryDto) {
    return this.searchService.search(query);
  }

  @Public()
  @Get('browse/new-releases')
  newReleases(
    @Query() query: PaginationQueryDto,
  ): Promise<Paginated<AlbumSummary>> {
    return this.searchService.newReleases(query);
  }

  @Public()
  @Get('browse/trending')
  trending(@Query() query: TrendingQueryDto): Promise<TrackSummary[]> {
    return this.searchService.trending(query);
  }
}
