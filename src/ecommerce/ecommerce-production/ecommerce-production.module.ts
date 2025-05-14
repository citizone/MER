import { Module } from '@nestjs/common';
import { EcommerceProductionService } from './ecommerce-production.service';
import { EcommerceProductionController } from './ecommerce-production.controller';

@Module({
  controllers: [EcommerceProductionController],
  providers: [EcommerceProductionService],
})
export class EcommerceProductionModule {}
