import { ApiProperty } from '@nestjs/swagger';
import { DiscountDto } from '@ecommerce-discounts/dto/discount.dto';
import { PaginationMetaDto } from '@ecommerce-production/dto/paginated-product-response.dto'; // Tái sử dụng

export class PaginatedDiscountResponseDto {
	@ApiProperty({ type: [DiscountDto], description: 'Danh sách chương trình giảm giá trên trang hiện tại' })
	data: DiscountDto[];

	@ApiProperty({ type: PaginationMetaDto, description: 'Thông tin phân trang' })
	meta: PaginationMetaDto;
}
