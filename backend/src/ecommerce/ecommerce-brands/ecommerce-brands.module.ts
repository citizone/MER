import { Module } from '@nestjs/common';
import { EcommerceBrandsService } from './ecommerce-brands.service';
import { EcommerceBrandsController } from './ecommerce-brands.controller';

@Module({
  controllers: [EcommerceBrandsController],
  providers: [EcommerceBrandsService],
})
export class EcommerceBrandsModule {}
