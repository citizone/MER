import { Injectable } from '@nestjs/common';
import { CreateEcommerceProductionOptionDto } from './dto/create-ecommerce-production-option.dto';
import { UpdateEcommerceProductionOptionDto } from './dto/update-ecommerce-production-option.dto';

@Injectable()
export class EcommerceProductionOptionsService {
  create(createEcommerceProductionOptionDto: CreateEcommerceProductionOptionDto) {
    return 'This action adds a new ecommerceProductionOption';
  }

  findAll() {
    return `This action returns all ecommerceProductionOptions`;
  }

  findOne(id: number) {
    return `This action returns a #${id} ecommerceProductionOption`;
  }

  update(id: number, updateEcommerceProductionOptionDto: UpdateEcommerceProductionOptionDto) {
    return `This action updates a #${id} ecommerceProductionOption`;
  }

  remove(id: number) {
    return `This action removes a #${id} ecommerceProductionOption`;
  }
}
