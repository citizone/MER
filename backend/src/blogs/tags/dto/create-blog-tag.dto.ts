import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, Length } from 'class-validator';

export class CreateBlogTagDto {
	@ApiProperty({ example: 'NestJS', description: 'Tên của thẻ (tag)' })
	@IsString()
	@IsNotEmpty()
	@Length(2, 50)
	name: string;

	@ApiPropertyOptional({
		example: 'nestjs',
		description: 'Slug duy nhất cho URL (nếu không cung cấp, có thể tự tạo từ tên)',
	})
	@IsString()
	@IsOptional()
	@Length(2, 75)
	slug?: string;

	@ApiPropertyOptional({ example: 'Các bài viết liên quan đến NestJS framework.', description: 'Mô tả ngắn về thẻ' })
	@IsString()
	@IsOptional()
	description?: string;
}
