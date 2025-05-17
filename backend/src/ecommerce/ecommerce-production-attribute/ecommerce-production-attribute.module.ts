import { Module } from '@nestjs/common';
import { EcommerceProductionAttributeService } from './ecommerce-production-attribute.service';
import { EcommerceProductionAttributeController } from './ecommerce-production-attribute.controller';

@Module({
  controllers: [EcommerceProductionAttributeController],
  providers: [EcommerceProductionAttributeService],
})
export class EcommerceProductionAttributeModule {}
