import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { FaqsFaqService } from './faqs-faq.service';
import { CreateFaqCategoryDto } from './dto/create-faq-category.dto';
import { UpdateFaqsFaqDto } from './dto/update-faqs-faq.dto';

@Controller('faqs-faq')
export class FaqsFaqController {
  constructor(private readonly faqsFaqService: FaqsFaqService) {}

  @Post()
  create(@Body() createFaqsFaqDto: CreateFaqCategoryDto) {
    return this.faqsFaqService.create(createFaqsFaqDto);
  }

  @Get()
  findAll() {
    return this.faqsFaqService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.faqsFaqService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateFaqsFaqDto: UpdateFaqsFaqDto) {
    return this.faqsFaqService.update(+id, updateFaqsFaqDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.faqsFaqService.remove(+id);
  }
}
