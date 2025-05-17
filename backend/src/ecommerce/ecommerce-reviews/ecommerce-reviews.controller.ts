import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { EcommerceReviewsService } from './ecommerce-reviews.service';
import { CreateEcommerceReviewDto } from './dto/create-ecommerce-review.dto';
import { UpdateEcommerceReviewDto } from './dto/update-ecommerce-review.dto';

@Controller('ecommerce-reviews')
export class EcommerceReviewsController {
  constructor(private readonly ecommerceReviewsService: EcommerceReviewsService) {}

  @Post()
  create(@Body() createEcommerceReviewDto: CreateEcommerceReviewDto) {
    return this.ecommerceReviewsService.create(createEcommerceReviewDto);
  }

  @Get()
  findAll() {
    return this.ecommerceReviewsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ecommerceReviewsService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateEcommerceReviewDto: UpdateEcommerceReviewDto) {
    return this.ecommerceReviewsService.update(+id, updateEcommerceReviewDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.ecommerceReviewsService.remove(+id);
  }
}
