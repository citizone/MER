import { Module } from '@nestjs/common';
import { EcommerceFlashSalesService } from './ecommerce-flash-sales.service';
import { EcommerceFlashSalesController } from './ecommerce-flash-sales.controller';

@Module({
  controllers: [EcommerceFlashSalesController],
  providers: [EcommerceFlashSalesService],
})
export class EcommerceFlashSalesModule {}
