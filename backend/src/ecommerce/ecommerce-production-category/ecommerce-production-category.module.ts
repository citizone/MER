import { Module } from '@nestjs/common';
import { EcommerceProductionCategoryService } from './ecommerce-production-category.service';
import { EcommerceProductionCategoryController } from './ecommerce-production-category.controller';

@Module({
  controllers: [EcommerceProductionCategoryController],
  providers: [EcommerceProductionCategoryService],
})
export class EcommerceProductionCategoryModule {}
