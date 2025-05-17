import { PartialType } from '@nestjs/mapped-types';
import { CreateEcommerceProductionDto } from './create-ecommerce-production.dto';

export class UpdateEcommerceProductionDto extends PartialType(CreateEcommerceProductionDto) {}
