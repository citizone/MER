import { ApiProperty } from '@nestjs/swagger';
import { BlogCategoryDto } from './blog-category.dto';
import { PaginationMetaDto } from '@ecommerce-production/dto/paginated-product-response.dto'; // Tái sử dụng PaginationMetaDto từ module khác (điều chỉnh đường dẫn nếu cần)

export class PaginatedBlogCategoryResponseDto {
	@ApiProperty({ type: [BlogCategoryDto], description: 'Danh sách danh mục blog trên trang hiện tại' })
	data: BlogCategoryDto[];

	@ApiProperty({ type: PaginationMetaDto, description: 'Thông tin phân trang' })
	meta: PaginationMetaDto;
}
