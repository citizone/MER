import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional } from 'class-validator';

export class UpdateRoleDto {
	@ApiPropertyOptional({
		description: 'New display name for the role',
		example: 'Super Administrator',
	})
	@IsString()
	@IsOptional()
	displayName?: string;

	@ApiPropertyOptional({
		description: 'Optional new description for the role',
		example: 'Manages users and system settings.',
	})
	@IsString()
	@IsOptional()
	description?: string;
}

// Lưu ý: 'key' của role thường không nên cho phép cập nhật vì nó là định danh.