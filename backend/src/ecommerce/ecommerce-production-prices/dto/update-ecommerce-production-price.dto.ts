import { PartialType } from '@nestjs/mapped-types';
import { CreateEcommerceProductionPriceDto } from './create-ecommerce-production-price.dto';

export class UpdateEcommerceProductionPriceDto extends PartialType(CreateEcommerceProductionPriceDto) {}
