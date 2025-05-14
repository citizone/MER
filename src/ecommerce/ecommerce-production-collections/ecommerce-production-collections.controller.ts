import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { EcommerceProductionCollectionsService } from './ecommerce-production-collections.service';
import { CreateEcommerceProductionCollectionDto } from './dto/create-ecommerce-production-collection.dto';
import { UpdateEcommerceProductionCollectionDto } from './dto/update-ecommerce-production-collection.dto';

@Controller('ecommerce-production-collections')
export class EcommerceProductionCollectionsController {
  constructor(private readonly ecommerceProductionCollectionsService: EcommerceProductionCollectionsService) {}

  @Post()
  create(@Body() createEcommerceProductionCollectionDto: CreateEcommerceProductionCollectionDto) {
    return this.ecommerceProductionCollectionsService.create(createEcommerceProductionCollectionDto);
  }

  @Get()
  findAll() {
    return this.ecommerceProductionCollectionsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ecommerceProductionCollectionsService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateEcommerceProductionCollectionDto: UpdateEcommerceProductionCollectionDto) {
    return this.ecommerceProductionCollectionsService.update(+id, updateEcommerceProductionCollectionDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.ecommerceProductionCollectionsService.remove(+id);
  }
}
