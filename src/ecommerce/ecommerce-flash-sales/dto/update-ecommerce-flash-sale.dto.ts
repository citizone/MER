import { PartialType } from '@nestjs/mapped-types';
import { CreateEcommerceFlashSaleDto } from './create-ecommerce-flash-sale.dto';

export class UpdateEcommerceFlashSaleDto extends PartialType(CreateEcommerceFlashSaleDto) {}
