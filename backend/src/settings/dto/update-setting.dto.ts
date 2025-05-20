import { ApiPropertyOptional } from '@nestjs/swagger'; // Hoặc ApiProperty với required: false
import { IsString, IsOptional, IsObject } from 'class-validator';

export class UpdateSettingDto {
	@ApiPropertyOptional({
		description: 'New value for the setting',
		example: 'My Updated App Name',
		type: 'object',
		additionalProperties: true,
	})
	@IsOptional()
	value?: any;

	@ApiPropertyOptional({
		description: 'Optional new description for the setting',
		example: 'Updated description.',
	})
	@IsString()
	@IsOptional()
	description?: string;
}