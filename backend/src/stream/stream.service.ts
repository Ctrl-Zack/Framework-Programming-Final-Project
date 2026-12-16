import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash } from 'crypto';
import { stat } from 'fs/promises';
import { isTrackPublic } from '../catalog/visibility';
import type { AuthUser } from '../common/guards/jwt-auth.guard';
import {
  dateKeyToDate,
  jakartaDateKey,
  jakartaDayStartUtc,
} from '../common/utils/dates';
import { StorageService } from '../files/storage.service';
import { PrismaService } from '../prisma/prisma.service';

const PREVIEW_SEC = 30; // guests hear about the first 30 seconds
const COUNT_THRESHOLD_SEC = 30; // a play counts after 30 s, or the whole track if shorter
const REPEAT_WINDOW_MS = 30_000; // the same listener's repeat report within 30 s is ignored
const LISTENED_TOLERANCE_SEC = 2; // players may report slightly more than the duration

export type StreamUrl = {
  url: string;
  previewOnly: boolean;
  expiresAt: string | null;
};
export type StreamSource = { path: string; mimeType: string; size: number };

/** Who the track is for: owner or admin may access non-public content. */
type Viewer = { id: string; role: AuthUser['role']; artistId: string | null };

@Injectable()
export class StreamService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly storage: StorageService,
  ) {}

  /** Logged-in viewers get a signed full-length URL; guests a token-less 30 s preview URL. */
  async streamUrl(
    trackId: string,
    viewer: AuthUser | undefined,
  ): Promise<StreamUrl> {
    const track = await this.loadTrack(trackId);
    if (!track.audioId || !this.canAccess(track, viewer))
      throw new NotFoundException('Track not found');

    if (!viewer)
      return {
        url: `/api/tracks/${trackId}/stream`,
        previewOnly: true,
        expiresAt: null,
      };

    const ttlSec = Number(
      this.config.getOrThrow<string>('STREAM_TOKEN_TTL_SEC'),
    );
    // Bound to one user and one track, signed with its own secret (not the access-token secret).
    const token = await this.jwt.signAsync(
      { sub: viewer.id, tid: trackId },
      {
        secret: this.config.getOrThrow<string>('JWT_STREAM_SECRET'),
        expiresIn: ttlSec,
      },
    );
    return {
      url: `/api/tracks/${trackId}/stream?token=${token}`,
      previewOnly: false,
      expiresAt: new Date(Date.now() + ttlSec * 1000).toISOString(),
    };
  }

  /**
   * Resolves the file to stream and how many bytes the caller may read.
   * Guests are capped at roughly the first 30 seconds: floor(size * 30 / duration) bytes.
   */
  async resolveSource(
    trackId: string,
    token: string | undefined,
  ): Promise<StreamSource> {
    const viewer = token
      ? await this.verifyStreamToken(token, trackId)
      : undefined;

    const track = await this.loadTrack(trackId);
    if (!track.audio || !this.canAccess(track, viewer))
      throw new NotFoundException('Track not found');

    const path = this.storage.absolute(track.audio.storedPath);
    const { size } = await stat(path).catch(() => {
      throw new NotFoundException('Track not found');
    });
    const capped = !viewer && track.durationSec > PREVIEW_SEC;
    return {
      path,
      mimeType: track.audio.mimeType,
      size: capped
        ? Math.floor((size * PREVIEW_SEC) / track.durationSec)
        : size,
    };
  }

  /** Counts a play if it passes the rules (PRODUCT_SPEC.md US-04, ARCHITECTURE.md section 5). */
  async reportPlay(
    trackId: string,
    viewer: AuthUser | undefined,
    ip: string,
    listenedSec: number,
  ): Promise<{ counted: boolean }> {
    const track = await this.loadTrack(trackId);
    if (!isTrackPublic(track, track.album)) {
      // Owners and admins previewing unreleased tracks never count, but get no error.
      if (track.album.deletedAt === null && this.isOwnerOrAdmin(track, viewer))
        return { counted: false };
      throw new NotFoundException('Track not found');
    }
    if (listenedSec > track.durationSec + LISTENED_TOLERANCE_SEC) {
      throw new BadRequestException('listenedSec is longer than the track');
    }
    if (listenedSec < Math.min(COUNT_THRESHOLD_SEC, track.durationSec))
      return { counted: false };

    const now = new Date();
    const todayKey = jakartaDateKey(now);
    const listenerKey = viewer
      ? `u:${viewer.id}`
      : `g:${this.guestHash(ip, todayKey)}`;

    const recent = await this.prisma.play.count({
      where: {
        listenerKey,
        trackId,
        playedAt: { gte: new Date(now.getTime() - REPEAT_WINDOW_MS) },
      },
    });
    if (recent > 0) return { counted: false };

    await this.prisma.$transaction(async (tx) => {
      const earlierToday = await tx.play.count({
        where: {
          listenerKey,
          trackId,
          playedAt: { gte: jakartaDayStartUtc(todayKey) },
        },
      });
      await tx.play.create({
        data: {
          trackId,
          userId: viewer?.id ?? null,
          listenerKey,
          listenedSec,
          playedAt: now,
        },
      });
      await tx.track.update({
        where: { id: trackId },
        data: { playCount: { increment: 1 } },
      });
      const firstToday = earlierToday === 0 ? 1 : 0;
      await tx.trackDailyStat.upsert({
        where: { trackId_date: { trackId, date: dateKeyToDate(todayKey) } },
        create: {
          trackId,
          date: dateKeyToDate(todayKey),
          plays: 1,
          uniqueListeners: firstToday,
        },
        update: {
          plays: { increment: 1 },
          uniqueListeners: { increment: firstToday },
        },
      });
    });
    return { counted: true };
  }

  // ---------- helpers ----------

  private async loadTrack(trackId: string) {
    const track = await this.prisma.track.findUnique({
      where: { id: trackId },
      include: { album: true, audio: true },
    });
    if (!track) throw new NotFoundException('Track not found');
    return track;
  }

  /** Public tracks for everyone; non-public (but not deleted) tracks for their owner and admins. */
  private canAccess(
    track: Awaited<ReturnType<StreamService['loadTrack']>>,
    viewer: Viewer | undefined,
  ): boolean {
    if (track.album.deletedAt) return false;
    return (
      isTrackPublic(track, track.album) || this.isOwnerOrAdmin(track, viewer)
    );
  }

  private isOwnerOrAdmin(
    track: { album: { artistId: string } },
    viewer: Viewer | undefined,
  ): boolean {
    return (
      !!viewer &&
      (viewer.role === 'ADMIN' || viewer.artistId === track.album.artistId)
    );
  }

  /** Invalid, expired or for another track -> 401; so is a token of a deleted or suspended user. */
  private async verifyStreamToken(
    token: string,
    trackId: string,
  ): Promise<Viewer> {
    let payload: { sub: string; tid: string };
    try {
      payload = await this.jwt.verifyAsync(token, {
        secret: this.config.getOrThrow<string>('JWT_STREAM_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired stream token');
    }
    if (payload.tid !== trackId)
      throw new UnauthorizedException('Invalid or expired stream token');

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        role: true,
        suspendedAt: true,
        artist: { select: { id: true } },
      },
    });
    if (!user || user.suspendedAt)
      throw new UnauthorizedException('Invalid or expired stream token');
    return { id: user.id, role: user.role, artistId: user.artist?.id ?? null };
  }

  /** Guests are told apart by a daily-salted hash of their IP; the raw IP is never stored. */
  private guestHash(ip: string, todayKey: string): string {
    return createHash('sha256')
      .update(
        ip + this.config.getOrThrow<string>('JWT_STREAM_SECRET') + todayKey,
      )
      .digest('hex')
      .slice(0, 32);
  }
}
