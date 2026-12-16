import { Module } from '@nestjs/common';
import { PlaylistsModule } from '../playlists/playlists.module';
import { AdminUsersService } from './admin-users.service';
import { AdminController } from './admin.controller';
import { ReportsService } from './reports.service';

@Module({
  imports: [PlaylistsModule],
  controllers: [AdminController],
  providers: [ReportsService, AdminUsersService],
})
export class AdminModule {}
