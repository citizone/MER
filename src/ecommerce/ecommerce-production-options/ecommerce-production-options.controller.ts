import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { EcommerceProductionOptionsService } from './ecommerce-production-options.service';
import { CreateEcommerceProductionOptionDto } from './dto/create-ecommerce-production-option.dto';
import { UpdateEcommerceProductionOptionDto } from './dto/update-ecommerce-production-option.dto';

@Controller('ecommerce-production-options')
export class EcommerceProductionOptionsController {
  constructor(private readonly ecommerceProductionOptionsService: EcommerceProductionOptionsService) {}

  @Post()
  create(@Body() createEcommerceProductionOptionDto: CreateEcommerceProductionOptionDto) {
    return this.ecommerceProductionOptionsService.create(createEcommerceProductionOptionDto);
  }

  @Get()
  findAll() {
    return this.ecommerceProductionOptionsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ecommerceProductionOptionsService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateEcommerceProductionOptionDto: UpdateEcommerceProductionOptionDto) {
    return this.ecommerceProductionOptionsService.update(+id, updateEcommerceProductionOptionDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.ecommerceProductionOptionsService.remove(+id);
  }
}
