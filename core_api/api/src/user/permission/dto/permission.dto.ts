import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PermissionDto {
	@ApiProperty({ description: 'ID duy nhất của quyền', example: 'perm-uuid-12345' })
	id: string;

	@ApiProperty({ example: 'Tạo Sản Phẩm' })
	name: string;

	@ApiProperty({ example: 'product:create' })
	key: string;

	@ApiProperty({ example: 'status' })
	status: string | number;

	@ApiProperty({ example: 'totalPages' })
	totalPages: number;

	@ApiPropertyOptional({ example: 'Cho phép người dùng tạo sản phẩm mới.' })
	description?: string;

	@ApiPropertyOptional({ example: 'Quản Lý Sản Phẩm' })
	group?: string;

	@ApiProperty({ description: 'Ngày giờ quyền được tạo' })
	createdAt: Date;

	@ApiProperty({ description: 'Ngày giờ quyền được cập nhật lần cuối' })
	updatedAt: Date;

	constructor(partial: Partial<PermissionDto>) {
		Object.assign(this, partial);
	}
}
