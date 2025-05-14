import { Module } from '@nestjs/common';
import { EcommerceOrdersService } from './ecommerce-orders.service';
import { EcommerceOrdersController } from './ecommerce-orders.controller';

@Module({
  controllers: [EcommerceOrdersController],
  providers: [EcommerceOrdersService],
})
export class EcommerceOrdersModule {}
