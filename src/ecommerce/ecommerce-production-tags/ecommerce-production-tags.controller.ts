import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { EcommerceProductionTagsService } from './ecommerce-production-tags.service';
import { CreateEcommerceProductionTagDto } from './dto/create-ecommerce-production-tag.dto';
import { UpdateEcommerceProductionTagDto } from './dto/update-ecommerce-production-tag.dto';

@Controller('ecommerce-production-tags')
export class EcommerceProductionTagsController {
  constructor(private readonly ecommerceProductionTagsService: EcommerceProductionTagsService) {}

  @Post()
  create(@Body() createEcommerceProductionTagDto: CreateEcommerceProductionTagDto) {
    return this.ecommerceProductionTagsService.create(createEcommerceProductionTagDto);
  }

  @Get()
  findAll() {
    return this.ecommerceProductionTagsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ecommerceProductionTagsService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateEcommerceProductionTagDto: UpdateEcommerceProductionTagDto) {
    return this.ecommerceProductionTagsService.update(+id, updateEcommerceProductionTagDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.ecommerceProductionTagsService.remove(+id);
  }
}
