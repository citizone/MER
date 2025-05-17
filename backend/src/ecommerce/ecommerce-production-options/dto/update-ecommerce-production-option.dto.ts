import { PartialType } from '@nestjs/mapped-types';
import { CreateEcommerceProductionOptionDto } from './create-ecommerce-production-option.dto';

export class UpdateEcommerceProductionOptionDto extends PartialType(CreateEcommerceProductionOptionDto) {}
