import { ApiProperty } from '@nestjs/swagger';
import { BrandDto } from '@ecommerce-brands/dto/brand.dto';
import { PaginationMetaDto } from '@ecommerce-production/dto/paginated-product-response.dto'; // Tái sử dụng PaginationMetaDto

export class PaginatedBrandResponseDto {
	@ApiProperty({ type: [BrandDto], description: 'Danh sách thương hiệu trên trang hiện tại' })
	data: BrandDto[];

	@ApiProperty({ type: PaginationMetaDto, description: 'Thông tin phân trang' })
	meta: PaginationMetaDto;
}
