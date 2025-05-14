import { Injectable } from '@nestjs/common';
import { CreateEcommerceFlashSaleDto } from './dto/create-ecommerce-flash-sale.dto';
import { UpdateEcommerceFlashSaleDto } from './dto/update-ecommerce-flash-sale.dto';

@Injectable()
export class EcommerceFlashSalesService {
  create(createEcommerceFlashSaleDto: CreateEcommerceFlashSaleDto) {
    return 'This action adds a new ecommerceFlashSale';
  }

  findAll() {
    return `This action returns all ecommerceFlashSales`;
  }

  findOne(id: number) {
    return `This action returns a #${id} ecommerceFlashSale`;
  }

  update(id: number, updateEcommerceFlashSaleDto: UpdateEcommerceFlashSaleDto) {
    return `This action updates a #${id} ecommerceFlashSale`;
  }

  remove(id: number) {
    return `This action removes a #${id} ecommerceFlashSale`;
  }
}
