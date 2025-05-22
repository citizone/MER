import { PartialType } from '@nestjs/mapped-types';
import { CreateBlogTagDto } from '@blogs-tags/dto/create-blog-tag.dto';

// Cho phép cập nhật name và description. Slug có thể được tự động cập nhật nếu name thay đổi và slug không được cung cấp riêng.
export class UpdateBlogTagDto extends PartialType(CreateBlogTagDto) {
}
