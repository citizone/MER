import { Injectable } from '@nestjs/common';
import { CreateFaqsCategoryDto } from './dto/create-faqs-category.dto';
import { UpdateFaqsCategoryDto } from './dto/update-faqs-category.dto';

@Injectable()
export class FaqsCategoryService {
  create(createFaqsCategoryDto: CreateFaqsCategoryDto) {
    return 'This action adds a new faqsCategory';
  }

  findAll() {
    return `This action returns all faqsCategory`;
  }

  findOne(id: number) {
    return `This action returns a #${id} faqsCategory`;
  }

  update(id: number, updateFaqsCategoryDto: UpdateFaqsCategoryDto) {
    return `This action updates a #${id} faqsCategory`;
  }

  remove(id: number) {
    return `This action removes a #${id} faqsCategory`;
  }
}
