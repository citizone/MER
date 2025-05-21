import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, Length, IsUUID } from 'class-validator';

export class CreateCategoryDto {
	@ApiProperty({ example: 'Điện Thoại Thông Minh', description: 'Tên danh mục' })
	@IsString()
	@IsNotEmpty()
	@Length(3, 100)
	name: string;

	@ApiPropertyOptional({ example: 'dien-thoai-thong-minh', description: 'Slug duy nhất cho URL (nếu không cung cấp, có thể tự tạo từ tên)' })
	@IsString()
	@IsOptional()
	@Length(3, 150)
	slug?: string;

	@ApiPropertyOptional({ example: 'Các loại điện thoại thông minh mới nhất từ các thương hiệu hàng đầu.', description: 'Mô tả danh mục' })
	@IsString()
	@IsOptional()
	description?: string;

	@ApiPropertyOptional({ example: 'https://placehold.co/400x300/EAEAEA/333333?text=DienThoai', description: 'URL hình ảnh đại diện cho danh mục' })
	@IsString()
	@IsOptional()
		// @IsUrl() // Bạn có thể thêm validation URL nếu muốn
	imageUrl?: string;

	@ApiPropertyOptional({ example: 'uuid-cua-danh-muc-cha', description: 'ID của danh mục cha (nếu đây là danh mục con)' })
	@IsUUID('4', { message: 'parentCategoryId phải là một UUID hợp lệ phiên bản 4' })
	@IsOptional()
	parentCategoryId?: string | null; // null nếu là danh mục gốc
}
