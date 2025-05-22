import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, Length, IsUUID, IsInt, Min, IsBoolean } from 'class-validator';

export class CreateFaqItemDto {
	@ApiProperty({
		example: 'Làm thế nào để đặt lại mật khẩu của tôi?',
		description: 'Câu hỏi thường gặp',
	})
	@IsString()
	@IsNotEmpty()
	@Length(10, 500)
	question: string;

	@ApiProperty({
		example: '<p>Để đặt lại mật khẩu, vui lòng truy cập trang "Quên mật khẩu" và làm theo hướng dẫn...</p>',
		description: 'Câu trả lời chi tiết cho câu hỏi (có thể chứa HTML)',
	})
	@IsString()
	@IsNotEmpty()
	answer: string;

	@ApiProperty({
		example: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
		description: 'ID của danh mục FAQ mà câu hỏi này thuộc về (UUID)',
	})
	@IsUUID('4', { message: 'faqCategoryId phải là một UUID hợp lệ phiên bản 4.' })
	@IsNotEmpty({ message: 'faqCategoryId không được để trống.' })
	faqCategoryId: string;

	@ApiPropertyOptional({
		example: true,
		description: 'Trạng thái hiển thị của FAQ item (true: hiển thị, false: ẩn)',
		default: true,
	})
	@IsBoolean()
	@IsOptional()
	isActive?: boolean = true;

	@ApiPropertyOptional({
		example: 1,
		description: 'Thứ tự hiển thị của FAQ item trong danh mục của nó',
		default: 0,
	})
	@IsInt()
	@Min(0)
	@IsOptional()
	sortOrder?: number = 0;
}
