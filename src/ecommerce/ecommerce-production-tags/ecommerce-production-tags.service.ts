import { Injectable } from '@nestjs/common';
import { CreateEcommerceProductionTagDto } from './dto/create-ecommerce-production-tag.dto';
import { UpdateEcommerceProductionTagDto } from './dto/update-ecommerce-production-tag.dto';

@Injectable()
export class EcommerceProductionTagsService {
  create(createEcommerceProductionTagDto: CreateEcommerceProductionTagDto) {
    return 'This action adds a new ecommerceProductionTag';
  }

  findAll() {
    return `This action returns all ecommerceProductionTags`;
  }

  findOne(id: number) {
    return `This action returns a #${id} ecommerceProductionTag`;
  }

  update(id: number, updateEcommerceProductionTagDto: UpdateEcommerceProductionTagDto) {
    return `This action updates a #${id} ecommerceProductionTag`;
  }

  remove(id: number) {
    return `This action removes a #${id} ecommerceProductionTag`;
  }
}
