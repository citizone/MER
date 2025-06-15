import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TopicCategoryDto {
	@ApiProperty({ description: 'ID duy nhất của danh mục chủ đề', example: 'topic-cat-uuid-123' })
	id: string;

	@ApiProperty()
	name: string;

	@ApiProperty()
	slug: string;

	@ApiPropertyOptional()
	description?: string;

	@ApiPropertyOptional()
	imageUrl?: string;

	@ApiPropertyOptional({ description: 'ID của danh mục cha, null nếu là danh mục gốc' })
	parentCategoryId?: string | null;

	@ApiPropertyOptional()
	sortOrder?: number;

	@ApiProperty({ description: 'Ngày giờ danh mục được tạo' })
	createdAt: Date;

	@ApiProperty({ description: 'Ngày giờ danh mục được cập nhật lần cuối' })
	updatedAt: Date;

	constructor(partial: Partial<TopicCategoryDto>) {
		Object.assign(this, partial);
	}
}
