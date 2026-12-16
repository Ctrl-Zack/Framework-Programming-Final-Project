import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { AnalyticsService } from '../analytics/analytics.service';
import { addDays, jakartaDateKey } from '../common/utils/dates';
import { wants } from '../mail/mail.listeners';
import { MailService } from '../mail/mail.service';
import { weeklyReport } from '../mail/templates';
import { PrismaService } from '../prisma/prisma.service';

/** Mondays at 08:00 Jakarta: E8 with the last 7 days to every artist who wants it. */
@Injectable()
export class WeeklyReportJob {
  private readonly logger = new Logger(WeeklyReportJob.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly analytics: AnalyticsService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  @Cron('0 8 * * 1', { timeZone: 'Asia/Jakarta', name: 'weekly-report' })
  async handleCron(): Promise<void> {
    this.logger.log(`Sent ${await this.run()} weekly report(s)`);
  }

  /** Returns how many reports were sent. One failing artist does not stop the others. */
  async run(now: Date = new Date()): Promise<number> {
    const today = jakartaDateKey(now);
    const artists = await this.prisma.artistProfile.findMany({
      where: { user: { suspendedAt: null } }, // ADR-044
      include: { user: true },
    });
    let sent = 0;
    for (const artist of artists) {
      if (!wants(artist.user.emailPrefs, 'weeklyReport')) continue;
      try {
        const summary = await this.analytics.summary(artist, 'week', today);
        const top = await this.analytics.topTracks(
          artist,
          { from: addDays(today, -6), to: today },
          3,
        );
        const email = weeklyReport(
          artist.user.displayName,
          {
            plays: summary.plays.value,
            playsChangePct: summary.plays.changePct,
            uniqueListeners: summary.uniqueListeners.value,
            newFollowers: summary.newFollowers.value,
            topTracks: top.map((t) => ({
              title: t.track.title,
              plays: t.plays,
            })),
          },
          `${this.config.getOrThrow<string>('APP_URL')}/studio`,
        );
        await this.mail.send({ to: artist.user.email, ...email });
        sent++;
      } catch (err) {
        this.logger.error(
          `Weekly report for artist ${artist.id} failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }
    return sent;
  }
}
