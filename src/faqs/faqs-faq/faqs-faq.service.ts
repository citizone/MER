import { Injectable } from '@nestjs/common';
import { CreateFaqsFaqDto } from './dto/create-faqs-faq.dto';
import { UpdateFaqsFaqDto } from './dto/update-faqs-faq.dto';

@Injectable()
export class FaqsFaqService {
  create(createFaqsFaqDto: CreateFaqsFaqDto) {
    return 'This action adds a new faqsFaq';
  }

  findAll() {
    return `This action returns all faqsFaq`;
  }

  findOne(id: number) {
    return `This action returns a #${id} faqsFaq`;
  }

  update(id: number, updateFaqsFaqDto: UpdateFaqsFaqDto) {
    return `This action updates a #${id} faqsFaq`;
  }

  remove(id: number) {
    return `This action removes a #${id} faqsFaq`;
  }
}
