import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FaqCategoryDto } from '../../categories/dto/faq-category.dto'; // Import DTO của FaqCategory

export class FaqItemDto {
	@ApiProperty({ description: 'ID duy nhất của FAQ item', example: 'g1h2i3j4-k5l6-7890-1234-567890mnopqr' })
	id: string;

	@ApiProperty()
	question: string;

	@ApiProperty()
	answer: string;

	@ApiPropertyOptional({ type: () => FaqCategoryDto, description: 'Danh mục FAQ mà câu hỏi này thuộc về' })
	category?: FaqCategoryDto; // Sẽ chứa thông tin chi tiết của danh mục

	// Hoặc nếu chỉ muốn ID và tên:
	// @ApiPropertyOptional({ description: 'ID của danh mục FAQ' })
	// faqCategoryId?: string;
	// @ApiPropertyOptional({ description: 'Tên của danh mục FAQ' })
	// faqCategoryName?: string;

	@ApiPropertyOptional()
	isActive?: boolean;

	@ApiPropertyOptional()
	sortOrder?: number;

	@ApiProperty({ description: 'Ngày giờ FAQ item được tạo' })
	createdAt: Date;

	@ApiProperty({ description: 'Ngày giờ FAQ item được cập nhật lần cuối' })
	updatedAt: Date;

	constructor(partial: Partial<FaqItemDto>) {
		Object.assign(this, partial);
	}
}
