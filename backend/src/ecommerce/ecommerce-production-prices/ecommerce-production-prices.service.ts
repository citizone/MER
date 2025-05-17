import { Injectable } from '@nestjs/common';
import { CreateEcommerceProductionPriceDto } from './dto/create-ecommerce-production-price.dto';
import { UpdateEcommerceProductionPriceDto } from './dto/update-ecommerce-production-price.dto';

@Injectable()
export class EcommerceProductionPricesService {
  create(createEcommerceProductionPriceDto: CreateEcommerceProductionPriceDto) {
    return 'This action adds a new ecommerceProductionPrice';
  }

  findAll() {
    return `This action returns all ecommerceProductionPrices`;
  }

  findOne(id: number) {
    return `This action returns a #${id} ecommerceProductionPrice`;
  }

  update(id: number, updateEcommerceProductionPriceDto: UpdateEcommerceProductionPriceDto) {
    return `This action updates a #${id} ecommerceProductionPrice`;
  }

  remove(id: number) {
    return `This action removes a #${id} ecommerceProductionPrice`;
  }
}
