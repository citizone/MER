import { Injectable } from '@nestjs/common';
import { CreateEcommerceReviewDto } from './dto/create-ecommerce-review.dto';
import { UpdateEcommerceReviewDto } from './dto/update-ecommerce-review.dto';

@Injectable()
export class EcommerceReviewsService {
  create(createEcommerceReviewDto: CreateEcommerceReviewDto) {
    return 'This action adds a new ecommerceReview';
  }

  findAll() {
    return `This action returns all ecommerceReviews`;
  }

  findOne(id: number) {
    return `This action returns a #${id} ecommerceReview`;
  }

  update(id: number, updateEcommerceReviewDto: UpdateEcommerceReviewDto) {
    return `This action updates a #${id} ecommerceReview`;
  }

  remove(id: number) {
    return `This action removes a #${id} ecommerceReview`;
  }
}
