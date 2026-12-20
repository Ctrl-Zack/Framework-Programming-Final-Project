import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { BlendsService } from '../blends/blends.service';

/** Every day at 00:15 Jakarta time, refreshes taste matches and tracks for all active Blends. */
@Injectable()
export class BlendRefreshJob {
  private readonly logger = new Logger(BlendRefreshJob.name);

  constructor(private readonly blends: BlendsService) {}

  @Cron('15 0 * * *', { timeZone: 'Asia/Jakarta', name: 'blend-refresh' })
  async handleCron(): Promise<void> {
    const count = await this.run();
    this.logger.log(`Refreshed ${count} active blend(s)`);
  }

  run(now: Date = new Date()): Promise<number> {
    return this.blends.refreshAllActive(now);
  }
}
