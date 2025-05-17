import { Injectable } from '@nestjs/common';
import { CreateEcommerceProductionDto } from './dto/create-ecommerce-production.dto';
import { UpdateEcommerceProductionDto } from './dto/update-ecommerce-production.dto';

@Injectable()
export class EcommerceProductionService {
  create(createEcommerceProductionDto: CreateEcommerceProductionDto) {
    return 'This action adds a new ecommerceProduction';
  }

  findAll() {
    return `This action returns all ecommerceProduction`;
  }

  findOne(id: number) {
    return `This action returns a #${id} ecommerceProduction`;
  }

  update(id: number, updateEcommerceProductionDto: UpdateEcommerceProductionDto) {
    return `This action updates a #${id} ecommerceProduction`;
  }

  remove(id: number) {
    return `This action removes a #${id} ecommerceProduction`;
  }
}
