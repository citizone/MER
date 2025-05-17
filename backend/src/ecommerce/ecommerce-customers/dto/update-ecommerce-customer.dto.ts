import { PartialType } from '@nestjs/mapped-types';
import { CreateEcommerceCustomerDto } from './create-ecommerce-customer.dto';

export class UpdateEcommerceCustomerDto extends PartialType(CreateEcommerceCustomerDto) {}
