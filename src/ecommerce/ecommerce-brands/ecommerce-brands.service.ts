import { Injectable } from '@nestjs/common';
import { CreateEcommerceBrandDto } from './dto/create-ecommerce-brand.dto';
import { UpdateEcommerceBrandDto } from './dto/update-ecommerce-brand.dto';

@Injectable()
export class EcommerceBrandsService {
  create(createEcommerceBrandDto: CreateEcommerceBrandDto) {
    return 'This action adds a new ecommerceBrand';
  }

  findAll() {
    return `This action returns all ecommerceBrands`;
  }

  findOne(id: number) {
    return `This action returns a #${id} ecommerceBrand`;
  }

  update(id: number, updateEcommerceBrandDto: UpdateEcommerceBrandDto) {
    return `This action updates a #${id} ecommerceBrand`;
  }

  remove(id: number) {
    return `This action removes a #${id} ecommerceBrand`;
  }
}
