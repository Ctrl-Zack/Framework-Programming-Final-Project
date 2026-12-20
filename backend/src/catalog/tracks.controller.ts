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
  UploadedFile,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { ApiOperation } from '@nestjs/swagger';
import { ApiFile } from '../common/decorators/api-file.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { LIMITS } from '../common/files/detect-file-type';
import type { AuthUser } from '../common/guards/jwt-auth.guard';
import { TrackDetail, TrackSummary } from './catalog.mapper';
import {
  BulkTracksDto,
  CreateTrackDto,
  ReplaceAudioDto,
  TrackVisibilityDto,
  UpdateTrackDto,
} from './dto/track.dto';
import { TracksService } from './tracks.service';
import { requireFile, UploadedFileLike } from './upload-utils';

const MAX_BULK_FILES = 10;

@Controller()
export class TracksController {
  constructor(private readonly tracks: TracksService) {}

  @Roles('ARTIST')
  @Post('albums/:id/tracks')
  @ApiFile('file', {
    title: { type: 'string' },
    explicit: { type: 'boolean' },
    lyrics: { type: 'string' },
    syncedLyricsLrc: { type: 'string' },
    peaks: { type: 'string' },
  })
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: LIMITS.audio } }),
  )
  create(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) albumId: string,
    @UploadedFile() file: UploadedFileLike | undefined,
    @Body() dto: CreateTrackDto,
  ): Promise<TrackSummary> {
    return this.tracks.create(user, albumId, requireFile(file), dto);
  }

  @Roles('ARTIST')
  @Post('albums/:id/tracks/bulk')
  @ApiOperation({
    summary:
      'Upload 1-10 audio files as tracks; titles come from the file names',
    description:
      'Files are processed one at a time. If a file fails, the tracks created from earlier files are kept and the error for the failing file is returned; later files are not processed.',
  })
  @ApiFile('files', {
    peaksList: { type: 'string' },
  })
  @UseInterceptors(
    FilesInterceptor('files', MAX_BULK_FILES, {
      limits: { fileSize: LIMITS.audio },
    }),
  )
  createBulk(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) albumId: string,
    @UploadedFiles() files: UploadedFileLike[] | undefined,
    @Body() dto: BulkTracksDto,
  ): Promise<TrackSummary[]> {
    return this.tracks.createBulk(
      user,
      albumId,
      requireFile(files?.length ? files : undefined),
      dto.peaksList,
    );
  }

  @Public()
  @Get('tracks/:id')
  get(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() viewer: AuthUser | undefined,
  ): Promise<TrackDetail> {
    return this.tracks.getDetail(id, viewer);
  }

  @Roles('ARTIST')
  @Patch('tracks/:id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTrackDto,
  ): Promise<TrackDetail> {
    return this.tracks.update(user, id, dto);
  }

  @Roles('ARTIST')
  @Put('tracks/:id/audio')
  @ApiFile('file', {
    peaks: { type: 'string' },
  })
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: LIMITS.audio } }),
  )
  replaceAudio(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: UploadedFileLike | undefined,
    @Body() dto: ReplaceAudioDto,
  ): Promise<TrackDetail> {
    return this.tracks.replaceAudio(user, id, requireFile(file), dto.peaks);
  }

  @Roles('ARTIST')
  @Patch('tracks/:id/visibility')
  setVisibility(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TrackVisibilityDto,
  ): Promise<TrackDetail> {
    return this.tracks.setHidden(user, id, dto.hidden);
  }

  @Roles('ARTIST')
  @Delete('tracks/:id')
  @HttpCode(204)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.tracks.remove(user, id);
  }
}
