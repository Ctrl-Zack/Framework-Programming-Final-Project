import { Controller, Get, Query } from '@nestjs/common';
import { AlbumSummary, TrackSummary } from '../catalog/catalog.mapper';
import { Public } from '../common/decorators/public.decorator';
import { Paginated, PaginationQueryDto } from '../common/pagination/pagination';
import {
  SearchQueryDto,
  SuggestQueryDto,
  TrendingQueryDto,
} from './dto/search.dto';
import { SearchService } from './search.service';
import { SearchSuggestion } from './suggestions.mapper';
import { SuggestionsService } from './suggestions.service';

@Controller()
export class SearchController {
  constructor(
    private readonly searchService: SearchService,
    private readonly suggestionsService: SuggestionsService,
  ) {}

  /** `type=all` returns `{ tracks, albums, artists, playlists }` (top 5 each); other types a paginated list. */
  @Public()
  @Get('search')
  search(@Query() query: SearchQueryDto) {
    return this.searchService.search(query);
  }

  /** Typo-tolerant name suggestions for the search box, closest first (B16). */
  @Public()
  @Get('search/suggest')
  suggest(@Query() query: SuggestQueryDto): Promise<SearchSuggestion[]> {
    return this.suggestionsService.suggest(query);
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
