import { PartialType } from '@nestjs/mapped-types';
import { CreateEcommerceProductionLabelDto } from './create-ecommerce-production-label.dto';

export class UpdateEcommerceProductionLabelDto extends PartialType(CreateEcommerceProductionLabelDto) {}
