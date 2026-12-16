import { Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module';
import { PlaylistsController } from './playlists.controller';
import { PlaylistsService } from './playlists.service';

@Module({
  imports: [FilesModule],
  controllers: [PlaylistsController],
  providers: [PlaylistsService],
  exports: [PlaylistsService], // reports check playlist visibility
})
export class PlaylistsModule {}
