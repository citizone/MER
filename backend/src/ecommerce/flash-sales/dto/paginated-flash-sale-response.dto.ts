import { ApiProperty } from '@nestjs/swagger';
import { FlashSaleDto } from '@ecommerce-flash-sales/dto/flash-sale.dto';
import { PaginationMetaDto } from '@ecommerce-production/dto/paginated-product-response.dto'; // Tái sử dụng

export class PaginatedFlashSaleResponseDto {
	@ApiProperty({ type: [FlashSaleDto], description: 'Danh sách sự kiện flash sale trên trang hiện tại' })
	data: FlashSaleDto[];

	@ApiProperty({ type: PaginationMetaDto, description: 'Thông tin phân trang' })
	meta: PaginationMetaDto;
}
