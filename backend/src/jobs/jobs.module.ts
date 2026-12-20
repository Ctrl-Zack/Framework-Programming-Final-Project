import { Module } from '@nestjs/common';
import { AnalyticsModule } from '../analytics/analytics.module';
import { BlendsModule } from '../blends/blends.module';
import { ReleasesModule } from '../releases/releases.module';
import { AdminDigestJob } from './admin-digest.job';
import { BlendRefreshJob } from './blend-refresh.job';
import { CleanupJob } from './cleanup.job';
import { ReleasePublisherJob } from './release-publisher.job';
import { WeeklyReportJob } from './weekly-report.job';

// The cron triggers only run when ScheduleModule is loaded (not in tests); tests call run().
@Module({
  imports: [ReleasesModule, AnalyticsModule, BlendsModule],
  providers: [
    ReleasePublisherJob,
    WeeklyReportJob,
    AdminDigestJob,
    CleanupJob,
    BlendRefreshJob,
  ],
})
export class JobsModule {}
