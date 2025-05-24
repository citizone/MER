import { ApiProperty } from '@nestjs/swagger';
import { TopicCategoryDto } from './topic-category.dto';
import { PaginationMetaDto } from '../../../ecommerce/products/dto/paginated-product-response.dto'; // Tái sử dụng

export class PaginatedTopicCategoryResponseDto {
	@ApiProperty({ type: [TopicCategoryDto], description: 'Danh sách danh mục chủ đề trên trang hiện tại' })
	data: TopicCategoryDto[];

	@ApiProperty({ type: PaginationMetaDto, description: 'Thông tin phân trang' })
	meta: PaginationMetaDto;
}
