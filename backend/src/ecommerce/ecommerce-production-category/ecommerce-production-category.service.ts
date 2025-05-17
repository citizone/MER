import { Injectable } from '@nestjs/common';
import { CreateEcommerceProductionCategoryDto } from './dto/create-ecommerce-production-category.dto';
import { UpdateEcommerceProductionCategoryDto } from './dto/update-ecommerce-production-category.dto';

@Injectable()
export class EcommerceProductionCategoryService {
  create(createEcommerceProductionCategoryDto: CreateEcommerceProductionCategoryDto) {
    return 'This action adds a new ecommerceProductionCategory';
  }

  findAll() {
    return `This action returns all ecommerceProductionCategory`;
  }

  findOne(id: number) {
    return `This action returns a #${id} ecommerceProductionCategory`;
  }

  update(id: number, updateEcommerceProductionCategoryDto: UpdateEcommerceProductionCategoryDto) {
    return `This action updates a #${id} ecommerceProductionCategory`;
  }

  remove(id: number) {
    return `This action removes a #${id} ecommerceProductionCategory`;
  }
}
