import { Module } from '@nestjs/common';
import { EcommerceProductionLabelsService } from './ecommerce-production-labels.service';
import { EcommerceProductionLabelsController } from './ecommerce-production-labels.controller';

@Module({
  controllers: [EcommerceProductionLabelsController],
  providers: [EcommerceProductionLabelsService],
})
export class EcommerceProductionLabelsModule {}
