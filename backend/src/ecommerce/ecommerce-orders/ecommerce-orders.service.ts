import { Injectable } from '@nestjs/common';
import { CreateEcommerceOrderDto } from './dto/create-ecommerce-order.dto';
import { UpdateEcommerceOrderDto } from './dto/update-ecommerce-order.dto';

@Injectable()
export class EcommerceOrdersService {
  create(createEcommerceOrderDto: CreateEcommerceOrderDto) {
    return 'This action adds a new ecommerceOrder';
  }

  findAll() {
    return `This action returns all ecommerceOrders`;
  }

  findOne(id: number) {
    return `This action returns a #${id} ecommerceOrder`;
  }

  update(id: number, updateEcommerceOrderDto: UpdateEcommerceOrderDto) {
    return `This action updates a #${id} ecommerceOrder`;
  }

  remove(id: number) {
    return `This action removes a #${id} ecommerceOrder`;
  }
}
