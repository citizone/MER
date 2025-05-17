import { Module } from '@nestjs/common';
import { EcommerceProductionTagsService } from './ecommerce-production-tags.service';
import { EcommerceProductionTagsController } from './ecommerce-production-tags.controller';

@Module({
  controllers: [EcommerceProductionTagsController],
  providers: [EcommerceProductionTagsService],
})
export class EcommerceProductionTagsModule {}
