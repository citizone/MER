import { Injectable } from '@nestjs/common';
import { CreateEcommerceProductionAttributeDto } from './dto/create-ecommerce-production-attribute.dto';
import { UpdateEcommerceProductionAttributeDto } from './dto/update-ecommerce-production-attribute.dto';

@Injectable()
export class EcommerceProductionAttributeService {
  create(createEcommerceProductionAttributeDto: CreateEcommerceProductionAttributeDto) {
    return 'This action adds a new ecommerceProductionAttribute';
  }

  findAll() {
    return `This action returns all ecommerceProductionAttribute`;
  }

  findOne(id: number) {
    return `This action returns a #${id} ecommerceProductionAttribute`;
  }

  update(id: number, updateEcommerceProductionAttributeDto: UpdateEcommerceProductionAttributeDto) {
    return `This action updates a #${id} ecommerceProductionAttribute`;
  }

  remove(id: number) {
    return `This action removes a #${id} ecommerceProductionAttribute`;
  }
}
