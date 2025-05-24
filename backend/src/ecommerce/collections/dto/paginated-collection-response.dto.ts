import { ApiProperty } from '@nestjs/swagger';
import { CollectionDto } from '@ecommerce-collections/dto/collection.dto';
import { PaginationMetaDto } from '@ecommerce-production/dto/paginated-product-response.dto'; // Tái sử dụng

export class PaginatedCollectionResponseDto {
	@ApiProperty({ type: [CollectionDto], description: 'Danh sách bộ sưu tập trên trang hiện tại' })
	data: CollectionDto[];

	@ApiProperty({ type: PaginationMetaDto, description: 'Thông tin phân trang' })
	meta: PaginationMetaDto;
}
