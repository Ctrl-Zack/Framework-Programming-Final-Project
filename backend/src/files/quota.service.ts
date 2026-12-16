import {
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Prisma } from '@prisma/client';
import { EVENTS, StorageThresholdCrossedEvent } from '../common/events';
import { PrismaService } from '../prisma/prisma.service';

const WARNING_RATIO = 0.9;

@Injectable()
export class QuotaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventEmitter2,
  ) {}

  /** Cheap check before writing to disk; `reserve` stays the authoritative check inside the transaction. */
  async assertFits(artistId: string, bytes: number): Promise<void> {
    const artist = await this.prisma.artistProfile.findUnique({
      where: { id: artistId },
      select: { storageUsedBytes: true, storageQuotaBytes: true },
    });
    if (!artist) throw new NotFoundException('Artist not found');
    const remaining = Math.max(
      0,
      artist.storageQuotaBytes - artist.storageUsedBytes,
    );
    if (bytes > remaining)
      throw new PayloadTooLargeException(
        `Storage quota exceeded: ${remaining} bytes remaining`,
      );
  }

  /**
   * Adds `bytes` to the artist's usage inside the caller's transaction.
   * The increment only happens if the result still fits, so two parallel uploads cannot both pass.
   */
  async reserve(
    tx: Prisma.TransactionClient,
    artistId: string,
    bytes: number,
  ): Promise<void> {
    const artist = await tx.artistProfile.findUnique({
      where: { id: artistId },
      select: { storageUsedBytes: true, storageQuotaBytes: true },
    });
    if (!artist) throw new NotFoundException('Artist not found');

    const quota = artist.storageQuotaBytes;
    const { count } = await tx.artistProfile.updateMany({
      where: { id: artistId, storageUsedBytes: { lte: quota - bytes } },
      data: { storageUsedBytes: { increment: bytes } },
    });
    if (count === 0) {
      const remaining = Math.max(0, quota - artist.storageUsedBytes);
      throw new PayloadTooLargeException(
        `Storage quota exceeded: ${remaining} bytes remaining`,
      );
    }
  }

  /** Subtracts `bytes` from the artist's usage, never going below zero. */
  async release(
    tx: Prisma.TransactionClient,
    artistId: string,
    bytes: number,
  ): Promise<void> {
    await tx.$executeRaw`
      UPDATE "ArtistProfile" SET "storageUsedBytes" = GREATEST("storageUsedBytes" - ${bytes}, 0)
      WHERE "id" = ${artistId}`;
  }

  /**
   * Call after a committed upload or deletion. Sends the 90% warning once per crossing
   * and re-arms it when usage drops back below 90%.
   */
  async afterChange(artistId: string): Promise<void> {
    const artist = await this.prisma.artistProfile.findUnique({
      where: { id: artistId },
      select: {
        storageUsedBytes: true,
        storageQuotaBytes: true,
        quotaWarnedAt: true,
      },
    });
    if (!artist) return;

    const { storageUsedBytes: usedBytes, storageQuotaBytes: quotaBytes } =
      artist;
    const aboveThreshold = usedBytes >= quotaBytes * WARNING_RATIO;

    if (aboveThreshold && !artist.quotaWarnedAt) {
      // Conditional update: only the request that actually sets the flag sends the event.
      const { count } = await this.prisma.artistProfile.updateMany({
        where: { id: artistId, quotaWarnedAt: null },
        data: { quotaWarnedAt: new Date() },
      });
      if (count === 1) {
        const payload: StorageThresholdCrossedEvent = {
          artistId,
          usedBytes,
          quotaBytes,
        };
        await this.events.emitAsync(EVENTS.storageThresholdCrossed, payload);
      }
    } else if (!aboveThreshold && artist.quotaWarnedAt) {
      await this.prisma.artistProfile.update({
        where: { id: artistId },
        data: { quotaWarnedAt: null },
      });
    }
  }
}
