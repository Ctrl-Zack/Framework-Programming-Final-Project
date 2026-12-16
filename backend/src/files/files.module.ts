import { Module } from '@nestjs/common';
import { MediaService } from './media.service';
import { QuotaService } from './quota.service';
import { StorageService } from './storage.service';

@Module({
  providers: [StorageService, MediaService, QuotaService],
  exports: [StorageService, MediaService, QuotaService],
})
export class FilesModule {}
