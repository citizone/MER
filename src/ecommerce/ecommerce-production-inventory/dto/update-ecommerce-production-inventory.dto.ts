import { PartialType } from '@nestjs/mapped-types';
import { CreateEcommerceProductionInventoryDto } from './create-ecommerce-production-inventory.dto';

export class UpdateEcommerceProductionInventoryDto extends PartialType(CreateEcommerceProductionInventoryDto) {}
