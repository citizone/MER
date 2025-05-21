import { ApiProperty } from '@nestjs/swagger';
import { ProductDto } from '@ecommerce-production/dto/ecommerce-product.dto';

export class PaginationMetaDto {
	@ApiProperty({ example: 100, description: 'Tổng số sản phẩm' })
	total: number;

	@ApiProperty({ example: 1, description: 'Trang hiện tại' })
	page: number;

	@ApiProperty({ example: 10, description: 'Số lượng sản phẩm mỗi trang' })
	limit: number;

	@ApiProperty({ example: 10, description: 'Tổng số trang' })
	totalPages: number;
}

export class PaginatedProductResponseDto {
	@ApiProperty({ type: [ProductDto], description: 'Danh sách sản phẩm trên trang hiện tại' })
	data: ProductDto[];

	@ApiProperty({ type: PaginationMetaDto, description: 'Thông tin phân trang' })
	meta: PaginationMetaDto;
}
