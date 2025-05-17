import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { EcommerceBrandsService } from './ecommerce-brands.service';
import { CreateEcommerceBrandDto } from './dto/create-ecommerce-brand.dto';
import { UpdateEcommerceBrandDto } from './dto/update-ecommerce-brand.dto';

@Controller('ecommerce-brands')
export class EcommerceBrandsController {
  constructor(private readonly ecommerceBrandsService: EcommerceBrandsService) {}

  @Post()
  create(@Body() createEcommerceBrandDto: CreateEcommerceBrandDto) {
    return this.ecommerceBrandsService.create(createEcommerceBrandDto);
  }

  @Get()
  findAll() {
    return this.ecommerceBrandsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ecommerceBrandsService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateEcommerceBrandDto: UpdateEcommerceBrandDto) {
    return this.ecommerceBrandsService.update(+id, updateEcommerceBrandDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.ecommerceBrandsService.remove(+id);
  }
}
