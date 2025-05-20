import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsOptional, IsObject } from 'class-validator';

export class CreateSettingDto {
	@ApiProperty({
		description: 'Unique key for the setting',
		example: 'site_name',
	})
	@IsString()
	@IsNotEmpty()
	key: string;

	@ApiProperty({
		description: 'Value of the setting (can be string, number, boolean, object)',
		example: 'My Awesome App',
		type: 'object', // Cho phép nhiều kiểu dữ liệu, Swagger sẽ hiển thị là object
		additionalProperties: true, // Allows flexibility for object contents
	})
	@IsNotEmpty()
	value: any; // Sử dụng `any` hoặc `unknown` cho giá trị linh hoạt, hoặc bạn có thể tạo union type

	@ApiProperty({
		description: 'Optional description for the setting',
		example: 'The official name of the website displayed to users.',
		required: false,
	})
	@IsString()
	@IsOptional()
	description?: string;
}