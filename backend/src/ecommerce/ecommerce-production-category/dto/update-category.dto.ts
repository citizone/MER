import { PartialType } from '@nestjs/mapped-types'; // Sử dụng mapped-types
import { CreateCategoryDto } from '@ecommerce-category/dto/create-category.dto';

export class UpdateCategoryDto extends PartialType(CreateCategoryDto) {}