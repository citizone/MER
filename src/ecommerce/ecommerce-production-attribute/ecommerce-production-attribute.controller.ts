import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { EcommerceProductionAttributeService } from './ecommerce-production-attribute.service';
import { CreateEcommerceProductionAttributeDto } from './dto/create-ecommerce-production-attribute.dto';
import { UpdateEcommerceProductionAttributeDto } from './dto/update-ecommerce-production-attribute.dto';

@Controller('ecommerce-production-attribute')
export class EcommerceProductionAttributeController {
  constructor(private readonly ecommerceProductionAttributeService: EcommerceProductionAttributeService) {}

  @Post()
  create(@Body() createEcommerceProductionAttributeDto: CreateEcommerceProductionAttributeDto) {
    return this.ecommerceProductionAttributeService.create(createEcommerceProductionAttributeDto);
  }

  @Get()
  findAll() {
    return this.ecommerceProductionAttributeService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ecommerceProductionAttributeService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateEcommerceProductionAttributeDto: UpdateEcommerceProductionAttributeDto) {
    return this.ecommerceProductionAttributeService.update(+id, updateEcommerceProductionAttributeDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.ecommerceProductionAttributeService.remove(+id);
  }
}
