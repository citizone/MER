import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { EcommerceDiscountsService } from './ecommerce-discounts.service';
import { CreateEcommerceDiscountDto } from './dto/create-ecommerce-discount.dto';
import { UpdateEcommerceDiscountDto } from './dto/update-ecommerce-discount.dto';

@Controller('ecommerce-discounts')
export class EcommerceDiscountsController {
  constructor(private readonly ecommerceDiscountsService: EcommerceDiscountsService) {}

  @Post()
  create(@Body() createEcommerceDiscountDto: CreateEcommerceDiscountDto) {
    return this.ecommerceDiscountsService.create(createEcommerceDiscountDto);
  }

  @Get()
  findAll() {
    return this.ecommerceDiscountsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ecommerceDiscountsService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateEcommerceDiscountDto: UpdateEcommerceDiscountDto) {
    return this.ecommerceDiscountsService.update(+id, updateEcommerceDiscountDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.ecommerceDiscountsService.remove(+id);
  }
}
