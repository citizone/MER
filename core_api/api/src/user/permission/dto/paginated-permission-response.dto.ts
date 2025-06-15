import { ApiProperty } from '@nestjs/swagger';
import { PermissionDto } from './permission.dto';
import { PaginationMetaDto } from '@ecommerce/production/dto/paginated-product-response.dto'; // Tái sử dụng

export class PaginatedPermissionResponseDto {
	@ApiProperty({ type: [PermissionDto], description: 'Danh sách quyền trên trang hiện tại' })
	data: PermissionDto[];

	@ApiProperty({ type: PaginationMetaDto, description: 'Thông tin phân trang' })
	meta: PaginationMetaDto;
}
