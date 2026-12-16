import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { MailService } from '../mail/mail.service';
import { adminDigest } from '../mail/templates';
import { PrismaService } from '../prisma/prisma.service';

/** Daily at 07:00 Jakarta: E9 to every active admin, only when there is something to do (ADR-044). */
@Injectable()
export class AdminDigestJob {
  private readonly logger = new Logger(AdminDigestJob.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  @Cron('0 7 * * *', { timeZone: 'Asia/Jakarta', name: 'admin-digest' })
  async handleCron(): Promise<void> {
    this.logger.log(`Sent ${await this.run()} admin digest(s)`);
  }

  async run(): Promise<number> {
    const [pendingReviews, openReports] = await Promise.all([
      this.prisma.album.count({
        where: { status: 'PENDING_REVIEW', deletedAt: null },
      }),
      this.prisma.report.count({ where: { status: 'OPEN' } }),
    ]);
    if (pendingReviews === 0 && openReports === 0) return 0;

    const admins = await this.prisma.user.findMany({
      where: { role: 'ADMIN', suspendedAt: null },
    });
    const url = `${this.config.getOrThrow<string>('APP_URL')}/admin`;
    let sent = 0;
    for (const admin of admins) {
      try {
        await this.mail.send({
          to: admin.email,
          ...adminDigest(admin.displayName, pendingReviews, openReports, url),
        });
        sent++;
      } catch (err) {
        this.logger.error(
          `Admin digest failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }
    return sent;
  }
}
