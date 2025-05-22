import { PartialType } from '@nestjs/mapped-types';
import { CreateFaqItemDto } from '@faqs-items/dto/create-faq-item.dto';
import { IsOptional, IsUUID, IsBoolean, IsInt, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateFaqItemDto extends PartialType(CreateFaqItemDto) {
	@ApiPropertyOptional({
		example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef',
		description: 'ID của danh mục FAQ mới. Gửi null để gỡ khỏi danh mục (nếu logic cho phép).',
	})

	@IsUUID('4', { message: 'faqCategoryId phải là một UUID hợp lệ phiên bản 4.' })
	@IsOptional()
	faqId: string | null; // Null đã được cho phép, không cần tùy chỉnh Partial thêm undefined

	@ApiPropertyOptional({
		example: false,
		description: 'Cập nhật trạng thái hiển thị',
	})
	@IsBoolean()
	@IsOptional()
	isActive?: boolean;

	@ApiPropertyOptional({
		example: 2,
		description: 'Cập nhật thứ tự hiển thị',
	})
	@IsInt()
	@Min(0)
	@IsOptional()
	sortOrder?: number;
}
