import { Module } from '@nestjs/common';
import { SearchController } from './search.controller';
import { SearchService } from './search.service';
import { SuggestionsService } from './suggestions.service';

@Module({
  controllers: [SearchController],
  providers: [SearchService, SuggestionsService],
})
export class SearchModule {}
