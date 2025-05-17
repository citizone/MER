import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { EcommerceProductionLabelsService } from './ecommerce-production-labels.service';
import { CreateEcommerceProductionLabelDto } from './dto/create-ecommerce-production-label.dto';
import { UpdateEcommerceProductionLabelDto } from './dto/update-ecommerce-production-label.dto';

@Controller('ecommerce-production-labels')
export class EcommerceProductionLabelsController {
  constructor(private readonly ecommerceProductionLabelsService: EcommerceProductionLabelsService) {}

  @Post()
  create(@Body() createEcommerceProductionLabelDto: CreateEcommerceProductionLabelDto) {
    return this.ecommerceProductionLabelsService.create(createEcommerceProductionLabelDto);
  }

  @Get()
  findAll() {
    return this.ecommerceProductionLabelsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ecommerceProductionLabelsService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateEcommerceProductionLabelDto: UpdateEcommerceProductionLabelDto) {
    return this.ecommerceProductionLabelsService.update(+id, updateEcommerceProductionLabelDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.ecommerceProductionLabelsService.remove(+id);
  }
}
