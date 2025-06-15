import { ApiProperty } from '@nestjs/swagger';
import { TopicItemDto } from '@topics-topics/dto/topic-item.dto';
import { PaginationMetaDto } from '@ecommerce-production/dto/paginated-product-response.dto'; // Tái sử dụng

export class PaginatedTopicItemResponseDto {
	@ApiProperty({ type: [TopicItemDto], description: 'Danh sách mục chủ đề trên trang hiện tại' })
	data: TopicItemDto[];

	@ApiProperty({ type: PaginationMetaDto, description: 'Thông tin phân trang' })
	meta: PaginationMetaDto;
}
