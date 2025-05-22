import { ApiProperty } from '@nestjs/swagger';
import { PostDto } from '@blogs-posts/dto/post.dto';
import { PaginationMetaDto } from '@ecommerce-production/dto/paginated-product-response.dto'; // Tái sử dụng

export class PaginatedPostResponseDto {
	@ApiProperty({ type: [PostDto], description: 'Danh sách bài viết trên trang hiện tại' })
	data: PostDto[];

	@ApiProperty({ type: PaginationMetaDto, description: 'Thông tin phân trang' })
	meta: PaginationMetaDto;
}
