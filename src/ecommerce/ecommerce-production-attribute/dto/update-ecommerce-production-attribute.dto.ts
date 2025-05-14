import { PartialType } from '@nestjs/mapped-types';
import { CreateEcommerceProductionAttributeDto } from './create-ecommerce-production-attribute.dto';

export class UpdateEcommerceProductionAttributeDto extends PartialType(CreateEcommerceProductionAttributeDto) {}
