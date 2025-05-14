import { Injectable } from '@nestjs/common';
import { CreateEcommerceDiscountDto } from './dto/create-ecommerce-discount.dto';
import { UpdateEcommerceDiscountDto } from './dto/update-ecommerce-discount.dto';

@Injectable()
export class EcommerceDiscountsService {
  create(createEcommerceDiscountDto: CreateEcommerceDiscountDto) {
    return 'This action adds a new ecommerceDiscount';
  }

  findAll() {
    return `This action returns all ecommerceDiscounts`;
  }

  findOne(id: number) {
    return `This action returns a #${id} ecommerceDiscount`;
  }

  update(id: number, updateEcommerceDiscountDto: UpdateEcommerceDiscountDto) {
    return `This action updates a #${id} ecommerceDiscount`;
  }

  remove(id: number) {
    return `This action removes a #${id} ecommerceDiscount`;
  }
}
