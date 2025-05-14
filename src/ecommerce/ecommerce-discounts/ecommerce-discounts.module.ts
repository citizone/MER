import { Module } from '@nestjs/common';
import { EcommerceDiscountsService } from './ecommerce-discounts.service';
import { EcommerceDiscountsController } from './ecommerce-discounts.controller';

@Module({
  controllers: [EcommerceDiscountsController],
  providers: [EcommerceDiscountsService],
})
export class EcommerceDiscountsModule {}
