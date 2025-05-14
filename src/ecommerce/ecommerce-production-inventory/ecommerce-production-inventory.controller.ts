import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { EcommerceProductionInventoryService } from './ecommerce-production-inventory.service';
import { CreateEcommerceProductionInventoryDto } from './dto/create-ecommerce-production-inventory.dto';
import { UpdateEcommerceProductionInventoryDto } from './dto/update-ecommerce-production-inventory.dto';

@Controller('ecommerce-production-inventory')
export class EcommerceProductionInventoryController {
  constructor(private readonly ecommerceProductionInventoryService: EcommerceProductionInventoryService) {}

  @Post()
  create(@Body() createEcommerceProductionInventoryDto: CreateEcommerceProductionInventoryDto) {
    return this.ecommerceProductionInventoryService.create(createEcommerceProductionInventoryDto);
  }

  @Get()
  findAll() {
    return this.ecommerceProductionInventoryService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ecommerceProductionInventoryService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateEcommerceProductionInventoryDto: UpdateEcommerceProductionInventoryDto) {
    return this.ecommerceProductionInventoryService.update(+id, updateEcommerceProductionInventoryDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.ecommerceProductionInventoryService.remove(+id);
  }
}
