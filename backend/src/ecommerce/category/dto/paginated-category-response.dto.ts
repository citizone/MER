import { ApiProperty } from '@nestjs/swagger';
import { CategoryDto } from './category.dto';
import { PaginationMetaDto } from '@ecommerce/production/dto/paginated-product-response.dto'; // Tái sử dụng PaginationMetaDto

export class PaginatedCategoryResponseDto {
	@ApiProperty({ type: [CategoryDto], description: 'Danh sách danh mục trên trang hiện tại' })
	data: CategoryDto[];

	@ApiProperty({ type: PaginationMetaDto, description: 'Thông tin phân trang' })
	meta: PaginationMetaDto;
}
