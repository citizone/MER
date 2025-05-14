import { Module } from '@nestjs/common';
import { EcommerceProductionCollectionsService } from './ecommerce-production-collections.service';
import { EcommerceProductionCollectionsController } from './ecommerce-production-collections.controller';

@Module({
  controllers: [EcommerceProductionCollectionsController],
  providers: [EcommerceProductionCollectionsService],
})
export class EcommerceProductionCollectionsModule {}
