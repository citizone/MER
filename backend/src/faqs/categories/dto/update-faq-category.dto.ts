import { PartialType } from '@nestjs/mapped-types';
import { CreateFaqCategoryDto } from '@faqs-categories/dto/create-faq-category.dto';

export class UpdateFaqCategoryDto extends PartialType(CreateFaqCategoryDto) {
}
