import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { EcommerceInvoicesService } from './ecommerce-invoices.service';
import { CreateEcommerceInvoiceDto } from './dto/create-ecommerce-invoice.dto';
import { UpdateEcommerceInvoiceDto } from './dto/update-ecommerce-invoice.dto';

@Controller('ecommerce-invoices')
export class EcommerceInvoicesController {
  constructor(private readonly ecommerceInvoicesService: EcommerceInvoicesService) {}

  @Post()
  create(@Body() createEcommerceInvoiceDto: CreateEcommerceInvoiceDto) {
    return this.ecommerceInvoicesService.create(createEcommerceInvoiceDto);
  }

  @Get()
  findAll() {
    return this.ecommerceInvoicesService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ecommerceInvoicesService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateEcommerceInvoiceDto: UpdateEcommerceInvoiceDto) {
    return this.ecommerceInvoicesService.update(+id, updateEcommerceInvoiceDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.ecommerceInvoicesService.remove(+id);
  }
}
