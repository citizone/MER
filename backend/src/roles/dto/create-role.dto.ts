import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';

export class CreateRoleDto {
	@ApiProperty({
		description: 'Unique key or name for the role (e.g., "admin", "editor")',
		example: 'admin',
	})
	@IsString()
	@IsNotEmpty()
	key: string; // Hoặc 'name' tùy bạn chọn làm định danh chính

	@ApiProperty({
		description: 'A user-friendly display name for the role',
		example: 'Administrator',
	})
	@IsString()
	@IsNotEmpty()
	displayName: string;

	@ApiProperty({
		description: 'Optional description for the role',
		example: 'Grants full access to all system features.',
		required: false,
	})
	@IsString()
	@IsOptional()
	description?: string;


	@ApiPropertyOptional({
		type: [String],
		example: ['product:create', 'product:read_list'],
		description: 'Mảng các khóa (keys) của quyền được gán cho vai trò này.',
	})
	@IsArray()
	@IsString({ each: true })
	@Matches(/^[a-z0-9_:]+$/, { each: true, message: 'Mỗi khóa quyền phải hợp lệ.' })
	@IsOptional()
	permissionKeys?: string[]; // <<< THÊM MỚI
}