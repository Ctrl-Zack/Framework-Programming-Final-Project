import { Module } from '@nestjs/common';
import { ReleasesModule } from '../releases/releases.module';
import { ReleasePublisherJob } from './release-publisher.job';

@Module({
  imports: [ReleasesModule],
  providers: [ReleasePublisherJob],
})
export class JobsModule {}
