import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class FaqCategoryDto {
	@ApiProperty({ description: 'ID duy nhất của danh mục FAQ', example: 'd1e2f3a4-b5c6-7890-1234-567890abcdef' })
	id: string;

	@ApiProperty()
	name: string;

	@ApiProperty()
	slug: string;

	@ApiPropertyOptional()
	description?: string;

	@ApiPropertyOptional()
	parentCategoryId: string;

	@ApiPropertyOptional()
	sortOrder?: number;

	@ApiProperty({ description: 'Ngày giờ danh mục được tạo' })
	createdAt: Date;

	@ApiProperty({ description: 'Ngày giờ danh mục được cập nhật lần cuối' })
	updatedAt: Date;


	constructor(partial: Partial<FaqCategoryDto>) {
		Object.assign(this, partial);
	}
}
