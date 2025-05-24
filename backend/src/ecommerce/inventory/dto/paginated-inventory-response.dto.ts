import { ApiProperty } from '@nestjs/swagger';
import { InventoryDto } from '@ecommerce-inventory/dto/inventory.dto';
import { PaginationMetaDto } from '@ecommerce-production/dto/paginated-product-response.dto'; // Tái sử dụng PaginationMetaDto

export class PaginatedInventoryResponseDto {
	@ApiProperty({ type: [InventoryDto], description: 'Danh sách tồn kho trên trang hiện tại' })
	data: InventoryDto[];

	@ApiProperty({ type: PaginationMetaDto, description: 'Thông tin phân trang' })
	meta: PaginationMetaDto;
}
