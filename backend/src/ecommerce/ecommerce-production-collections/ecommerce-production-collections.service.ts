import { Injectable } from '@nestjs/common';
import { CreateEcommerceProductionCollectionDto } from './dto/create-ecommerce-production-collection.dto';
import { UpdateEcommerceProductionCollectionDto } from './dto/update-ecommerce-production-collection.dto';

@Injectable()
export class EcommerceProductionCollectionsService {
  create(createEcommerceProductionCollectionDto: CreateEcommerceProductionCollectionDto) {
    return 'This action adds a new ecommerceProductionCollection';
  }

  findAll() {
    return `This action returns all ecommerceProductionCollections`;
  }

  findOne(id: number) {
    return `This action returns a #${id} ecommerceProductionCollection`;
  }

  update(id: number, updateEcommerceProductionCollectionDto: UpdateEcommerceProductionCollectionDto) {
    return `This action updates a #${id} ecommerceProductionCollection`;
  }

  remove(id: number) {
    return `This action removes a #${id} ecommerceProductionCollection`;
  }
}
