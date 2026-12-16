import { Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module';
import { AlbumsController } from './albums.controller';
import { AlbumsService } from './albums.service';
import { ArtistsController } from './artists.controller';
import { ArtistsService } from './artists.service';
import { TracksController } from './tracks.controller';
import { TracksService } from './tracks.service';

@Module({
  imports: [FilesModule],
  controllers: [AlbumsController, TracksController, ArtistsController],
  providers: [AlbumsService, TracksService, ArtistsService],
  exports: [AlbumsService, TracksService],
})
export class CatalogModule {}
