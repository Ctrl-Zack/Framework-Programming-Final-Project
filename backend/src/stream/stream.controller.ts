import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { createReadStream } from 'fs';
import type { Request, Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import type { AuthUser } from '../common/guards/jwt-auth.guard';
import { ReportPlayDto } from './dto/play.dto';
import { parseRange } from './range';
import { StreamService, StreamUrl } from './stream.service';

@Controller('tracks')
export class StreamController {
  constructor(private readonly stream: StreamService) {}

  @Public()
  @Get(':id/stream-url')
  streamUrl(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() viewer: AuthUser | undefined,
  ): Promise<StreamUrl> {
    return this.stream.streamUrl(id, viewer);
  }

  /**
   * Audio bytes with HTTP Range support: 206 for a range, 200 for the whole file, 416 when
   * the range cannot be satisfied. The token in the query string is never logged.
   */
  @Public()
  @Get(':id/stream')
  async play(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('token') token: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const source = await this.stream.resolveSource(id, token || undefined);
    const range = parseRange(req.headers.range, source.size);

    res.set({
      'Accept-Ranges': 'bytes',
      'Content-Type': source.mimeType,
      'Cache-Control': 'private, no-store',
    });
    if (range === 'invalid') {
      res.status(416).set('Content-Range', `bytes */${source.size}`).end();
      return;
    }

    const { start, end } = range ?? { start: 0, end: source.size - 1 };
    if (range)
      res
        .status(206)
        .set('Content-Range', `bytes ${start}-${end}/${source.size}`);
    else res.status(200);
    res.set('Content-Length', String(end - start + 1));

    const file = createReadStream(source.path, { start, end });
    file.on('error', () => res.destroy());
    file.pipe(res);
  }

  @Public()
  @Post(':id/plays')
  @HttpCode(200)
  reportPlay(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReportPlayDto,
    @CurrentUser() viewer: AuthUser | undefined,
    @Req() req: Request,
  ): Promise<{ counted: boolean }> {
    return this.stream.reportPlay(
      id,
      viewer,
      req.ip ?? 'unknown',
      dto.listenedSec,
    );
  }
}
