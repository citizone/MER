import { PartialType } from '@nestjs/mapped-types';
import { CreateEcommerceOrderDto } from './create-ecommerce-order.dto';

export class UpdateEcommerceOrderDto extends PartialType(CreateEcommerceOrderDto) {}
