import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import {
  AuthEmailEvent,
  BlendActivatedEvent,
  BlendInvitedEvent,
  EVENTS,
  PlaylistInvitedEvent,
  ReleasePublishedEvent,
  ReleaseStatusChangedEvent,
  ReleaseSubmittedEvent,
  StorageThresholdCrossedEvent,
} from '../common/events';
import { PrismaService } from '../prisma/prisma.service';
import { Email } from './templates';
import * as T from './templates';
import { MailService } from './mail.service';

const FOLLOWER_CHUNK = 50; // E5 goes out in batches so a popular artist does not open hundreds of connections at once
const DECISIONS = new Set<string>(['PUBLISHED', 'REJECTED', 'TAKEN_DOWN']);

/**
 * Turns domain events into emails. Every handler catches and logs its own errors: a mail
 * problem must never fail the request that emitted the event (ADR-020).
 */
@Injectable()
export class MailListeners {
  private readonly logger = new Logger(MailListeners.name);
  private readonly appUrl: string;

  constructor(
    private readonly mail: MailService,
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.appUrl = config.getOrThrow<string>('APP_URL');
  }

  @OnEvent(EVENTS.authVerifyEmail)
  async onVerifyEmail(e: AuthEmailEvent): Promise<void> {
    await this.safely('E1', () =>
      this.deliver(
        e.email,
        T.verifyEmail(
          e.displayName,
          this.link(`/verify-email?token=${e.token}`),
        ),
      ),
    );
  }

  @OnEvent(EVENTS.authPasswordReset)
  async onPasswordReset(e: AuthEmailEvent): Promise<void> {
    await this.safely('E2', () =>
      this.deliver(
        e.email,
        T.resetPassword(
          e.displayName,
          this.link(`/reset-password?token=${e.token}`),
        ),
      ),
    );
  }

  @OnEvent(EVENTS.releaseSubmitted)
  async onSubmitted(e: ReleaseSubmittedEvent): Promise<void> {
    await this.safely('E3', async () => {
      const album = await this.albumWithOwner(e.albumId);
      await this.deliver(
        album.artist.user.email,
        T.releaseSubmitted(album.artist.user.displayName, album.title),
      );
    });
  }

  /** Only decisions are emailed (approve, reject, take down or unpublish); submit and reopen are not. */
  @OnEvent(EVENTS.releaseStatusChanged)
  async onStatusChanged(e: ReleaseStatusChangedEvent): Promise<void> {
    if (!DECISIONS.has(e.to)) return;
    await this.safely('E4', async () => {
      const album = await this.albumWithOwner(e.albumId);
      const email = T.releaseDecision(
        album.artist.user.displayName,
        album.title,
        e.to as T.Decision,
        e.reason,
        this.link(`/studio/albums/${album.id}`),
      );
      await this.deliver(album.artist.user.email, email);
    });
  }

  /** Followers who did not turn off `newReleases`; suspended accounts are skipped (ADR-044). */
  @OnEvent(EVENTS.releasePublished)
  async onPublished(e: ReleasePublishedEvent): Promise<void> {
    await this.safely('E5', async () => {
      const album = await this.prisma.album.findUniqueOrThrow({
        where: { id: e.albumId },
        include: { artist: true },
      });
      const follows = await this.prisma.follow.findMany({
        where: { artistId: album.artistId, user: { suspendedAt: null } },
        select: {
          user: {
            select: { email: true, displayName: true, emailPrefs: true },
          },
        },
      });
      const recipients = follows
        .map((f) => f.user)
        .filter((u) => wants(u.emailPrefs, 'newReleases'));
      const url = this.link(`/album/${album.id}`);
      for (let i = 0; i < recipients.length; i += FOLLOWER_CHUNK) {
        await Promise.all(
          recipients
            .slice(i, i + FOLLOWER_CHUNK)
            .map((u) =>
              this.deliver(
                u.email,
                T.newRelease(
                  u.displayName,
                  album.artist.artistName,
                  album.title,
                  url,
                ),
              ),
            ),
        );
      }
    });
  }

  @OnEvent(EVENTS.playlistInvited)
  async onInvited(e: PlaylistInvitedEvent): Promise<void> {
    await this.safely('E6', async () => {
      const [playlist, invitee, inviter] = await Promise.all([
        this.prisma.playlist.findUniqueOrThrow({ where: { id: e.playlistId } }),
        this.prisma.user.findUniqueOrThrow({ where: { id: e.inviteeId } }),
        this.prisma.user.findUniqueOrThrow({ where: { id: e.inviterId } }),
      ]);
      await this.deliver(
        invitee.email,
        T.playlistInvite(
          invitee.displayName,
          inviter.displayName,
          playlist.title,
          e.role,
          this.link('/library'),
        ),
      );
    });
  }

  @OnEvent(EVENTS.storageThresholdCrossed)
  async onStorage(e: StorageThresholdCrossedEvent): Promise<void> {
    await this.safely('E7', async () => {
      const artist = await this.prisma.artistProfile.findUniqueOrThrow({
        where: { id: e.artistId },
        include: { user: true },
      });
      const usedPct = Math.round((e.usedBytes / e.quotaBytes) * 1000) / 10;
      await this.deliver(
        artist.user.email,
        T.storageAlmostFull(artist.user.displayName, usedPct),
      );
    });
  }

  @OnEvent(EVENTS.blendInvited)
  async onBlendInvited(e: BlendInvitedEvent): Promise<void> {
    await this.safely('E10', async () => {
      const [blend, invitee, inviter] = await Promise.all([
        this.prisma.blend.findUniqueOrThrow({ where: { id: e.blendId } }),
        this.prisma.user.findUniqueOrThrow({ where: { id: e.inviteeId } }),
        this.prisma.user.findUniqueOrThrow({ where: { id: e.inviterId } }),
      ]);
      await this.deliver(
        invitee.email,
        T.blendInvite(
          invitee.displayName,
          inviter.displayName,
          blend.title,
          this.link('/invites'),
        ),
      );
    });
  }

  @OnEvent(EVENTS.blendActivated)
  async onBlendActivated(e: BlendActivatedEvent): Promise<void> {
    await this.safely('E11', async () => {
      const [blend, joiner] = await Promise.all([
        this.prisma.blend.findUniqueOrThrow({
          where: { id: e.blendId },
          include: {
            members: {
              where: { status: 'JOINED', user: { suspendedAt: null } },
              include: { user: true },
            },
          },
        }),
        this.prisma.user.findUniqueOrThrow({ where: { id: e.joinedUserId } }),
      ]);
      const url = this.link(`/blend/${blend.id}`);
      const recipients = blend.members.filter(
        (m) => m.userId !== e.joinedUserId,
      );
      await Promise.all(
        recipients.map((m) =>
          this.deliver(
            m.user.email,
            T.blendActivated(
              m.user.displayName,
              joiner.displayName,
              blend.title,
              blend.matchScore,
              url,
            ),
          ),
        ),
      );
    });
  }

  // ---------- helpers ----------

  private deliver(to: string, email: Email): Promise<void> {
    return this.mail.send({ to, ...email });
  }

  private link(path: string): string {
    return `${this.appUrl}${path}`;
  }

  private albumWithOwner(albumId: string) {
    return this.prisma.album.findUniqueOrThrow({
      where: { id: albumId },
      include: { artist: { include: { user: true } } },
    });
  }

  /** Logs the email code and the error message only: never recipients or links (they hold tokens). */
  private async safely(code: string, fn: () => Promise<void>): Promise<void> {
    try {
      await fn();
    } catch (err) {
      this.logger.error(
        `${code} failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}

/** `emailPrefs` is JSON; a missing key means "on" (the default). */
export function wants(
  prefs: unknown,
  key: 'newReleases' | 'weeklyReport',
): boolean {
  return (prefs as Record<string, unknown> | null)?.[key] !== false;
}
