import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { EcommerceProductionPricesService } from './ecommerce-production-prices.service';
import { CreateEcommerceProductionPriceDto } from './dto/create-ecommerce-production-price.dto';
import { UpdateEcommerceProductionPriceDto } from './dto/update-ecommerce-production-price.dto';

@Controller('ecommerce-production-prices')
export class EcommerceProductionPricesController {
  constructor(private readonly ecommerceProductionPricesService: EcommerceProductionPricesService) {}

  @Post()
  create(@Body() createEcommerceProductionPriceDto: CreateEcommerceProductionPriceDto) {
    return this.ecommerceProductionPricesService.create(createEcommerceProductionPriceDto);
  }

  @Get()
  findAll() {
    return this.ecommerceProductionPricesService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ecommerceProductionPricesService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateEcommerceProductionPriceDto: UpdateEcommerceProductionPriceDto) {
    return this.ecommerceProductionPricesService.update(+id, updateEcommerceProductionPriceDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.ecommerceProductionPricesService.remove(+id);
  }
}
