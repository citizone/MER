import { Injectable } from '@nestjs/common';
import { CreateEcommerceProductionLabelDto } from './dto/create-ecommerce-production-label.dto';
import { UpdateEcommerceProductionLabelDto } from './dto/update-ecommerce-production-label.dto';

@Injectable()
export class EcommerceProductionLabelsService {
  create(createEcommerceProductionLabelDto: CreateEcommerceProductionLabelDto) {
    return 'This action adds a new ecommerceProductionLabel';
  }

  findAll() {
    return `This action returns all ecommerceProductionLabels`;
  }

  findOne(id: number) {
    return `This action returns a #${id} ecommerceProductionLabel`;
  }

  update(id: number, updateEcommerceProductionLabelDto: UpdateEcommerceProductionLabelDto) {
    return `This action updates a #${id} ecommerceProductionLabel`;
  }

  remove(id: number) {
    return `This action removes a #${id} ecommerceProductionLabel`;
  }
}
