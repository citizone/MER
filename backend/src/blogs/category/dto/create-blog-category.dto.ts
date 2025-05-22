import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, Length, IsUUID } from 'class-validator';

export class CreateBlogCategoryDto {
	@ApiProperty({ example: 'Lập Trình Backend', description: 'Tên danh mục blog' })
	@IsString()
	@IsNotEmpty()
	@Length(3, 100)
	name: string;

	@ApiPropertyOptional({
		example: 'lap-trinh-backend',
		description: 'Slug duy nhất cho URL (nếu không cung cấp, có thể tự tạo từ tên)',
	})
	@IsString()
	@IsOptional()
	@Length(3, 150)
	slug?: string;

	@ApiPropertyOptional({
		example: 'Các bài viết về phát triển backend, API, cơ sở dữ liệu...',
		description: 'Mô tả danh mục blog',
	})
	@IsString()
	@IsOptional()
	description?: string;

	@ApiPropertyOptional({
		example: 'uuid-cua-danh-muc-cha-blog',
		description: 'ID của danh mục cha (nếu đây là danh mục con)',
	})
	@IsUUID('4', { message: 'parentCategoryId phải là một UUID hợp lệ phiên bản 4' })
	@IsOptional()
	parentCategoryId?: string | null;
}
