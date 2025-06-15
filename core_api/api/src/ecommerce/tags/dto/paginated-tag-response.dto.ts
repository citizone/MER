import { ApiProperty } from '@nestjs/swagger';
import { TagDto } from './tag.dto';
import { PaginationMetaDto } from '@ecommerce-production/dto/paginated-product-response.dto'; // Tái sử dụng PaginationMetaDto

export class PaginatedTagResponseDto {
	@ApiProperty({ type: [TagDto], description: 'Danh sách thẻ trên trang hiện tại' })
	data: TagDto[];

	@ApiProperty({ type: PaginationMetaDto, description: 'Thông tin phân trang' })
	meta: PaginationMetaDto;
}
