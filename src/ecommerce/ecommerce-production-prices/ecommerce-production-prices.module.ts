import { Module } from '@nestjs/common';
import { EcommerceProductionPricesService } from './ecommerce-production-prices.service';
import { EcommerceProductionPricesController } from './ecommerce-production-prices.controller';

@Module({
  controllers: [EcommerceProductionPricesController],
  providers: [EcommerceProductionPricesService],
})
export class EcommerceProductionPricesModule {}
