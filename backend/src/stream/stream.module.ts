import { Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module';
import { StreamController } from './stream.controller';
import { StreamService } from './stream.service';

@Module({
  imports: [FilesModule],
  controllers: [StreamController],
  providers: [StreamService],
})
export class StreamModule {}
