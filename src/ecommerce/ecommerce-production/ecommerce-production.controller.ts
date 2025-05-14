import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { EcommerceProductionService } from './ecommerce-production.service';
import { CreateEcommerceProductionDto } from './dto/create-ecommerce-production.dto';
import { UpdateEcommerceProductionDto } from './dto/update-ecommerce-production.dto';

@Controller('ecommerce-production')
export class EcommerceProductionController {
  constructor(private readonly ecommerceProductionService: EcommerceProductionService) {}

  @Post()
  create(@Body() createEcommerceProductionDto: CreateEcommerceProductionDto) {
    return this.ecommerceProductionService.create(createEcommerceProductionDto);
  }

  @Get()
  findAll() {
    return this.ecommerceProductionService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ecommerceProductionService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateEcommerceProductionDto: UpdateEcommerceProductionDto) {
    return this.ecommerceProductionService.update(+id, updateEcommerceProductionDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.ecommerceProductionService.remove(+id);
  }
}
