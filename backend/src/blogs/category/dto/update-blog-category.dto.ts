import { PartialType } from '@nestjs/mapped-types';
import { CreateBlogCategoryDto } from '@blogs-categories/dto/create-blog-category.dto';

export class UpdateBlogCategoryDto extends PartialType(CreateBlogCategoryDto) {
}
