import { Module } from '@nestjs/common';
import { EcommerceProductionOptionsService } from './ecommerce-production-options.service';
import { EcommerceProductionOptionsController } from './ecommerce-production-options.controller';

@Module({
  controllers: [EcommerceProductionOptionsController],
  providers: [EcommerceProductionOptionsService],
})
export class EcommerceProductionOptionsModule {}
