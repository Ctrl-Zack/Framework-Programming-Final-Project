import { Global, Module } from '@nestjs/common';
import { MailListeners } from './mail.listeners';
import { MailService } from './mail.service';

/** Global so the jobs can send without importing it; nothing else calls MailService directly. */
@Global()
@Module({
  providers: [MailService, MailListeners],
  exports: [MailService],
})
export class MailModule {}
