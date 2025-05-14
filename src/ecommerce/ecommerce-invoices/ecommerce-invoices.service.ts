import { Injectable } from '@nestjs/common';
import { CreateEcommerceInvoiceDto } from './dto/create-ecommerce-invoice.dto';
import { UpdateEcommerceInvoiceDto } from './dto/update-ecommerce-invoice.dto';

@Injectable()
export class EcommerceInvoicesService {
  create(createEcommerceInvoiceDto: CreateEcommerceInvoiceDto) {
    return 'This action adds a new ecommerceInvoice';
  }

  findAll() {
    return `This action returns all ecommerceInvoices`;
  }

  findOne(id: number) {
    return `This action returns a #${id} ecommerceInvoice`;
  }

  update(id: number, updateEcommerceInvoiceDto: UpdateEcommerceInvoiceDto) {
    return `This action updates a #${id} ecommerceInvoice`;
  }

  remove(id: number) {
    return `This action removes a #${id} ecommerceInvoice`;
  }
}
