import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { EcommerceOrdersService } from './ecommerce-orders.service';
import { CreateEcommerceOrderDto } from './dto/create-ecommerce-order.dto';
import { UpdateEcommerceOrderDto } from './dto/update-ecommerce-order.dto';

@Controller('ecommerce-orders')
export class EcommerceOrdersController {
  constructor(private readonly ecommerceOrdersService: EcommerceOrdersService) {}

  @Post()
  create(@Body() createEcommerceOrderDto: CreateEcommerceOrderDto) {
    return this.ecommerceOrdersService.create(createEcommerceOrderDto);
  }

  @Get()
  findAll() {
    return this.ecommerceOrdersService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ecommerceOrdersService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateEcommerceOrderDto: UpdateEcommerceOrderDto) {
    return this.ecommerceOrdersService.update(+id, updateEcommerceOrderDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.ecommerceOrdersService.remove(+id);
  }
}
