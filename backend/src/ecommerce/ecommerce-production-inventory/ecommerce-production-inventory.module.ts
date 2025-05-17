import { Module } from '@nestjs/common';
import { EcommerceProductionInventoryService } from './ecommerce-production-inventory.service';
import { EcommerceProductionInventoryController } from './ecommerce-production-inventory.controller';

@Module({
  controllers: [EcommerceProductionInventoryController],
  providers: [EcommerceProductionInventoryService],
})
export class EcommerceProductionInventoryModule {}
