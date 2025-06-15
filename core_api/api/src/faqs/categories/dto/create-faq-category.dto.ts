import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsOptional, IsString, Length, Min } from 'class-validator';

export class CreateFaqCategoryDto {

	@ApiProperty({ example: 'Vấn đề về Tài Khoản', description: 'Tên danh mục FAQ' })
	@IsString()
	@IsNotEmpty()
	@Length(3, 150)
	name: string;

	@ApiPropertyOptional({
		example: 'van-de-ve-tai-khoan',
		description: 'Slug duy nhất cho URL (nếu không cung cấp, có thể tự tạo từ tên)',
	})
	@IsString()
	@IsOptional()
	@Length(3, 200)
	slug?: string;

	@ApiPropertyOptional({
		example: 'Các câu hỏi thường gặp liên quan đến quản lý tài khoản người dùng.',
		description: 'Mô tả ngắn về danh mục FAQ',
	})
	@IsString()
	@IsOptional()
	description?: string;

	@ApiPropertyOptional({ example: 1, description: 'Thứ tự hiển thị của danh mục', default: 0 })
	@IsInt()
	@Min(0)
	@IsOptional()
	sortOrder?: number = 0;

	// @ApiProperty({ description: 'Ngày giờ danh mục được tạo' })
	// createdAt: Date;
	//
	// @ApiProperty({ description: 'Ngày giờ danh mục được cập nhật lần cuối' })
	// updatedAt: Date;
}
