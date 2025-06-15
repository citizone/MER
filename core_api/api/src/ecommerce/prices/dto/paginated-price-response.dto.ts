import { ApiProperty } from '@nestjs/swagger';
import { PriceDto } from '@ecommerce-prices/dto/price.dto';
import { PaginationMetaDto } from '@ecommerce-production/dto/paginated-product-response.dto'; // Tái sử dụng

export class PaginatedPriceResponseDto {
	@ApiProperty({ type: [PriceDto], description: 'Danh sách các bản ghi giá trên trang hiện tại' })
	data: PriceDto[];

	@ApiProperty({ type: PaginationMetaDto, description: 'Thông tin phân trang' })
	meta: PaginationMetaDto;
}
