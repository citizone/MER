import { PartialType } from '@nestjs/mapped-types';
import { CreateLabelDto } from '@ecommerce-labels/dto/create-label.dto';

// Slug thường được tạo tự động dựa trên name và không nên cho phép cập nhật trực tiếp
// để tránh phá vỡ URL. Nếu name thay đổi, service có thể tự cập nhật slug.
export class UpdateLabelDto extends PartialType(CreateLabelDto) {
}
