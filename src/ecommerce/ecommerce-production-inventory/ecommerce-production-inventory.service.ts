import { Injectable } from '@nestjs/common';
import { CreateEcommerceProductionInventoryDto } from './dto/create-ecommerce-production-inventory.dto';
import { UpdateEcommerceProductionInventoryDto } from './dto/update-ecommerce-production-inventory.dto';

@Injectable()
export class EcommerceProductionInventoryService {
  create(createEcommerceProductionInventoryDto: CreateEcommerceProductionInventoryDto) {
    return 'This action adds a new ecommerceProductionInventory';
  }

  findAll() {
    return `This action returns all ecommerceProductionInventory`;
  }

  findOne(id: number) {
    return `This action returns a #${id} ecommerceProductionInventory`;
  }

  update(id: number, updateEcommerceProductionInventoryDto: UpdateEcommerceProductionInventoryDto) {
    return `This action updates a #${id} ecommerceProductionInventory`;
  }

  remove(id: number) {
    return `This action removes a #${id} ecommerceProductionInventory`;
  }
}
