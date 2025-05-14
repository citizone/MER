import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { EcommerceProductionCategoryService } from './ecommerce-production-category.service';
import { CreateEcommerceProductionCategoryDto } from './dto/create-ecommerce-production-category.dto';
import { UpdateEcommerceProductionCategoryDto } from './dto/update-ecommerce-production-category.dto';

@Controller('ecommerce-production-category')
export class EcommerceProductionCategoryController {
  constructor(private readonly ecommerceProductionCategoryService: EcommerceProductionCategoryService) {}

  @Post()
  create(@Body() createEcommerceProductionCategoryDto: CreateEcommerceProductionCategoryDto) {
    return this.ecommerceProductionCategoryService.create(createEcommerceProductionCategoryDto);
  }

  @Get()
  findAll() {
    return this.ecommerceProductionCategoryService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ecommerceProductionCategoryService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateEcommerceProductionCategoryDto: UpdateEcommerceProductionCategoryDto) {
    return this.ecommerceProductionCategoryService.update(+id, updateEcommerceProductionCategoryDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.ecommerceProductionCategoryService.remove(+id);
  }
}
