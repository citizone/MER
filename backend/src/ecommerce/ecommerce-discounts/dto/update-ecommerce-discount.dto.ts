import { PartialType } from '@nestjs/mapped-types';
import { CreateEcommerceDiscountDto } from './create-ecommerce-discount.dto';

export class UpdateEcommerceDiscountDto extends PartialType(CreateEcommerceDiscountDto) {}
