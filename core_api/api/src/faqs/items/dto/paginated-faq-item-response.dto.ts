import { ApiProperty } from '@nestjs/swagger';
import { FaqItemDto } from './faq-item.dto';
import { PaginationMetaDto } from '@ecommerce-production/dto/paginated-product-response.dto'; // Tái sử dụng

export class PaginatedFaqItemResponseDto {
	@ApiProperty({ type: [FaqItemDto], description: 'Danh sách FAQ items trên trang hiện tại' })
	data: FaqItemDto[];

	@ApiProperty({ type: PaginationMetaDto, description: 'Thông tin phân trang' })
	meta: PaginationMetaDto;
}
