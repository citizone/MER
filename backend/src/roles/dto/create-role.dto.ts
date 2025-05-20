import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsOptional } from 'class-validator';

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
}