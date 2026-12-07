import { Module } from '@nestjs/common';
import { ForwardChainingService } from './forward-chaining.service';

@Module({
  providers: [ForwardChainingService],
  exports: [ForwardChainingService],
})
export class InferenceModule {}
