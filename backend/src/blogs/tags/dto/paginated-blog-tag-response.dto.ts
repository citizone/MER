import { ApiProperty } from '@nestjs/swagger';
import { BlogTagDto } from '@blogs-tags/dto/blog-tag.dto';
import { PaginationMetaDto } from '@ecommerce-production/dto/paginated-product-response.dto'; // Tái sử dụng PaginationMetaDto

export class PaginatedBlogTagResponseDto {
	@ApiProperty({ type: [BlogTagDto], description: 'Danh sách thẻ blog trên trang hiện tại' })
	data: BlogTagDto[];

	@ApiProperty({ type: PaginationMetaDto, description: 'Thông tin phân trang' })
	meta: PaginationMetaDto;
}
