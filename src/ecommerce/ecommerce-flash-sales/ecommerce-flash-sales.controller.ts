import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { EcommerceFlashSalesService } from './ecommerce-flash-sales.service';
import { CreateEcommerceFlashSaleDto } from './dto/create-ecommerce-flash-sale.dto';
import { UpdateEcommerceFlashSaleDto } from './dto/update-ecommerce-flash-sale.dto';

@Controller('ecommerce-flash-sales')
export class EcommerceFlashSalesController {
  constructor(private readonly ecommerceFlashSalesService: EcommerceFlashSalesService) {}

  @Post()
  create(@Body() createEcommerceFlashSaleDto: CreateEcommerceFlashSaleDto) {
    return this.ecommerceFlashSalesService.create(createEcommerceFlashSaleDto);
  }

  @Get()
  findAll() {
    return this.ecommerceFlashSalesService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ecommerceFlashSalesService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateEcommerceFlashSaleDto: UpdateEcommerceFlashSaleDto) {
    return this.ecommerceFlashSalesService.update(+id, updateEcommerceFlashSaleDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.ecommerceFlashSalesService.remove(+id);
  }
}
