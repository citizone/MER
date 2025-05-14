import { Module } from '@nestjs/common';
import { EcommerceInvoicesService } from './ecommerce-invoices.service';
import { EcommerceInvoicesController } from './ecommerce-invoices.controller';

@Module({
  controllers: [EcommerceInvoicesController],
  providers: [EcommerceInvoicesService],
})
export class EcommerceInvoicesModule {}
