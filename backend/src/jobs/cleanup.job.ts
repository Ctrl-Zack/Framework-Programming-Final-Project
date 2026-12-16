import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';

const REVOKED_KEEP_MS = 7 * 24 * 60 * 60 * 1000; // revoked refresh tokens are kept 7 days for reuse detection

/** Daily at 03:00 Jakarta: deletes expired tokens. */
@Injectable()
export class CleanupJob {
  private readonly logger = new Logger(CleanupJob.name);

  constructor(private readonly prisma: PrismaService) {}

  @Cron('0 3 * * *', { timeZone: 'Asia/Jakarta', name: 'cleanup' })
  async handleCron(): Promise<void> {
    const { refreshTokens, emailTokens } = await this.run();
    this.logger.log(
      `Deleted ${refreshTokens} refresh and ${emailTokens} email token(s)`,
    );
  }

  async run(
    now: Date = new Date(),
  ): Promise<{ refreshTokens: number; emailTokens: number }> {
    const refresh = await this.prisma.refreshToken.deleteMany({
      where: {
        OR: [
          { expiresAt: { lt: now } },
          { revokedAt: { lt: new Date(now.getTime() - REVOKED_KEEP_MS) } },
        ],
      },
    });
    const email = await this.prisma.emailToken.deleteMany({
      where: { expiresAt: { lt: now } },
    });
    return { refreshTokens: refresh.count, emailTokens: email.count };
  }
}
