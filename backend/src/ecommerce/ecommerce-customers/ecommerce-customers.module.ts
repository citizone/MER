import { Module } from '@nestjs/common';
import { EcommerceCustomersService } from './ecommerce-customers.service';
import { EcommerceCustomersController } from './ecommerce-customers.controller';

@Module({
  controllers: [EcommerceCustomersController],
  providers: [EcommerceCustomersService],
})
export class EcommerceCustomersModule {}
