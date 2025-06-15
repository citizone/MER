import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class BlogCategoryDto {
	@ApiProperty({ description: 'ID duy nhất của danh mục blog', example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef' })
	id: string;

	@ApiProperty()
	name: string;

	@ApiProperty()
	slug: string;

	@ApiPropertyOptional()
	description?: string;

	@ApiPropertyOptional({ description: 'ID của danh mục cha, null nếu là danh mục gốc' })
	parentCategoryId?: string | null;

	// Nếu bạn muốn hiển thị thông tin danh mục cha lồng nhau:
	// @ApiPropertyOptional({ type: () => BlogCategoryDto, description: 'Danh mục cha (nếu có)' })
	// parentCategory?: BlogCategoryDto;

	@ApiProperty({ description: 'Ngày giờ danh mục được tạo' })
	createdAt: Date;

	@ApiProperty({ description: 'Ngày giờ danh mục được cập nhật lần cuối' })
	updatedAt: Date;

	constructor(partial: Partial<BlogCategoryDto>) {
		Object.assign(this, partial);
	}
}
