import { ApiProperty } from '@nestjs/swagger';
import { ProductOptionDto } from '@ecommerce-product-options/dto/product-option.dto';
import { PaginationMetaDto } from '@ecommerce-production/dto/paginated-product-response.dto'; // Tái sử dụng PaginationMetaDto

export class PaginatedProductOptionResponseDto {
	@ApiProperty({ type: [ProductOptionDto], description: 'Danh sách tùy chọn sản phẩm trên trang hiện tại' })
	data: ProductOptionDto[];

	@ApiProperty({ type: PaginationMetaDto, description: 'Thông tin phân trang' })
	meta: PaginationMetaDto;
}
