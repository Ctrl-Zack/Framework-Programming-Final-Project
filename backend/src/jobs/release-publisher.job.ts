import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { ReleasesService } from '../releases/releases.service';

/** Every day at 00:00 Jakarta time, publishes approved albums whose release date has arrived. */
@Injectable()
export class ReleasePublisherJob {
  private readonly logger = new Logger(ReleasePublisherJob.name);

  constructor(private readonly releases: ReleasesService) {}

  // Thin wrapper: tests call run() directly (the scheduler is not loaded in tests).
  @Cron('0 0 * * *', { timeZone: 'Asia/Jakarta', name: 'release-publisher' })
  async handleCron(): Promise<void> {
    const count = await this.run();
    this.logger.log(`Published ${count} scheduled release(s)`);
  }

  run(now: Date = new Date()): Promise<number> {
    return this.releases.publishDue(now);
  }
}
