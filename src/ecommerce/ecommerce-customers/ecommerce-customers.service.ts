import { Injectable } from '@nestjs/common';
import { CreateEcommerceCustomerDto } from './dto/create-ecommerce-customer.dto';
import { UpdateEcommerceCustomerDto } from './dto/update-ecommerce-customer.dto';

@Injectable()
export class EcommerceCustomersService {
  create(createEcommerceCustomerDto: CreateEcommerceCustomerDto) {
    return 'This action adds a new ecommerceCustomer';
  }

  findAll() {
    return `This action returns all ecommerceCustomers`;
  }

  findOne(id: number) {
    return `This action returns a #${id} ecommerceCustomer`;
  }

  update(id: number, updateEcommerceCustomerDto: UpdateEcommerceCustomerDto) {
    return `This action updates a #${id} ecommerceCustomer`;
  }

  remove(id: number) {
    return `This action removes a #${id} ecommerceCustomer`;
  }
}
