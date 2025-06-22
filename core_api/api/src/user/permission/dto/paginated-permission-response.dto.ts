import { ApiProperty } from '@nestjs/swagger';
import { PermissionDto } from './permission.dto';

export class PaginationMetaDto {
	@ApiProperty({ example: 100, description: 'Tổng số mục' })
	totalItems: number;

	@ApiProperty({ example: 10, description: 'Số mục trong trang hiện tại' })
	itemCount: number;

	@ApiProperty({ example: 10, description: 'Số mục trên mỗi trang' })
	itemsPerPage: number;

	@ApiProperty({ example: 10, description: 'Tổng số trang' })
	totalPages: number;

	@ApiProperty({ example: 'status' })
	status: string | number;

	@ApiProperty({ example: 1, description: 'Trang hiện tại' })
	currentPage: number;
}

export class PaginatedPermissionResponseDto {
	@ApiProperty({ type: [PermissionDto] })
	data: PermissionDto[];

	@ApiProperty({ type: () => PaginationMetaDto })
	meta: PaginationMetaDto;
}
    