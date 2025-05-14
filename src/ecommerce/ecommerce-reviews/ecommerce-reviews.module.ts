import { Module } from '@nestjs/common';
import { EcommerceReviewsService } from './ecommerce-reviews.service';
import { EcommerceReviewsController } from './ecommerce-reviews.controller';

@Module({
  controllers: [EcommerceReviewsController],
  providers: [EcommerceReviewsService],
})
export class EcommerceReviewsModule {}
