import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { EcommerceCustomersService } from './ecommerce-customers.service';
import { CreateEcommerceCustomerDto } from './dto/create-ecommerce-customer.dto';
import { UpdateEcommerceCustomerDto } from './dto/update-ecommerce-customer.dto';

@Controller('ecommerce-customers')
export class EcommerceCustomersController {
  constructor(private readonly ecommerceCustomersService: EcommerceCustomersService) {}

  @Post()
  create(@Body() createEcommerceCustomerDto: CreateEcommerceCustomerDto) {
    return this.ecommerceCustomersService.create(createEcommerceCustomerDto);
  }

  @Get()
  findAll() {
    return this.ecommerceCustomersService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ecommerceCustomersService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateEcommerceCustomerDto: UpdateEcommerceCustomerDto) {
    return this.ecommerceCustomersService.update(+id, updateEcommerceCustomerDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.ecommerceCustomersService.remove(+id);
  }
}
