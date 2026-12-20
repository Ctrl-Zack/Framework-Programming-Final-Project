import { Module } from '@nestjs/common';
import { BlendEngineService } from './blend-engine.service';
import { BlendsController } from './blends.controller';
import { BlendsService } from './blends.service';

@Module({
  controllers: [BlendsController],
  providers: [BlendEngineService, BlendsService],
  exports: [BlendsService],
})
export class BlendsModule {}
