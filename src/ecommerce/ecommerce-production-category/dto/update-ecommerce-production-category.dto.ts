import { PartialType } from '@nestjs/mapped-types';
import { CreateEcommerceProductionCategoryDto } from './create-ecommerce-production-category.dto';

export class UpdateEcommerceProductionCategoryDto extends PartialType(CreateEcommerceProductionCategoryDto) {}
