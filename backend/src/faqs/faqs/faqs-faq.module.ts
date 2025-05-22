import { Module } from '@nestjs/common';
import { FaqsFaqService } from './faqs-faq.service';
import { FaqsFaqController } from './faqs-faq.controller';

@Module({
  controllers: [FaqsFaqController],
  providers: [FaqsFaqService],
})
export class FaqsFaqModule {}
