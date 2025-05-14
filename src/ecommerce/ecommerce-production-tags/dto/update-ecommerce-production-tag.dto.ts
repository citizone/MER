import { PartialType } from '@nestjs/mapped-types';
import { CreateEcommerceProductionTagDto } from './create-ecommerce-production-tag.dto';

export class UpdateEcommerceProductionTagDto extends PartialType(CreateEcommerceProductionTagDto) {}
