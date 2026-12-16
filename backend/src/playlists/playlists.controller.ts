import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { requireFile, UploadedFileLike } from '../catalog/upload-utils';
import { ApiFile } from '../common/decorators/api-file.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { LIMITS } from '../common/files/detect-file-type';
import type { AuthUser } from '../common/guards/jwt-auth.guard';
import { Paginated } from '../common/pagination/pagination';
import {
  AddTrackDto,
  CollaboratorRoleDto,
  CreatePlaylistDto,
  InviteDto,
  MyPlaylistsQueryDto,
  ReorderDto,
  UpdatePlaylistDto,
} from './dto/playlist.dto';
import {
  Collaborator,
  Invite,
  PlaylistDetail,
  PlaylistSummary,
} from './playlists.mapper';
import { PlaylistsService } from './playlists.service';

@Controller()
export class PlaylistsController {
  constructor(private readonly playlists: PlaylistsService) {}

  @Post('playlists')
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreatePlaylistDto,
  ): Promise<PlaylistDetail> {
    return this.playlists.create(user, dto);
  }

  @Get('me/playlists')
  listMine(
    @CurrentUser() user: AuthUser,
    @Query() query: MyPlaylistsQueryDto,
  ): Promise<Paginated<PlaylistSummary>> {
    return this.playlists.listMine(user, query);
  }

  /** Public and unlisted playlists are readable without logging in. */
  @Public()
  @Get('playlists/:id')
  get(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser | undefined,
  ): Promise<PlaylistDetail> {
    return this.playlists.get(id, user);
  }

  @Patch('playlists/:id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePlaylistDto,
  ): Promise<PlaylistDetail> {
    return this.playlists.update(user, id, dto);
  }

  @Delete('playlists/:id')
  @HttpCode(204)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.playlists.remove(user, id);
  }

  @Post('playlists/:id/cover')
  @ApiFile('file')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: LIMITS.cover } }),
  )
  uploadCover(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: UploadedFileLike | undefined,
  ): Promise<PlaylistDetail> {
    return this.playlists.uploadCover(user, id, requireFile(file));
  }

  @Post('playlists/:id/tracks')
  addTrack(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddTrackDto,
  ): Promise<PlaylistDetail> {
    return this.playlists.addTrack(user, id, dto.trackId);
  }

  // Declared before `tracks/:entryId` routes; PUT and DELETE differ anyway.
  @Put('playlists/:id/tracks/order')
  reorder(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReorderDto,
  ): Promise<PlaylistDetail> {
    return this.playlists.reorder(user, id, dto.entryIds);
  }

  @Delete('playlists/:id/tracks/:entryId')
  removeEntry(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('entryId', ParseUUIDPipe) entryId: string,
  ): Promise<PlaylistDetail> {
    return this.playlists.removeEntry(user, id, entryId);
  }

  @Post('playlists/:id/collaborators')
  invite(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: InviteDto,
  ): Promise<Collaborator> {
    return this.playlists.invite(user, id, dto.username, dto.role);
  }

  @Patch('playlists/:id/collaborators/:userId')
  updateRole(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: CollaboratorRoleDto,
  ): Promise<Collaborator> {
    return this.playlists.updateRole(user, id, userId, dto.role);
  }

  @Delete('playlists/:id/collaborators/:userId')
  @HttpCode(204)
  removeCollaborator(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<void> {
    return this.playlists.removeCollaborator(user, id, userId);
  }

  @Get('me/invites')
  listInvites(@CurrentUser() user: AuthUser): Promise<Invite[]> {
    return this.playlists.listInvites(user);
  }

  @Post('me/invites/:playlistId/accept')
  @HttpCode(200)
  accept(
    @CurrentUser() user: AuthUser,
    @Param('playlistId', ParseUUIDPipe) playlistId: string,
  ): Promise<PlaylistSummary> {
    return this.playlists.acceptInvite(user, playlistId);
  }

  @Post('me/invites/:playlistId/decline')
  @HttpCode(204)
  decline(
    @CurrentUser() user: AuthUser,
    @Param('playlistId', ParseUUIDPipe) playlistId: string,
  ): Promise<void> {
    return this.playlists.declineInvite(user, playlistId);
  }
}
