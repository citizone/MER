import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CategoryDto {
	@ApiProperty({ description: 'ID duy nhất của danh mục', example: 'f47ac10b-58cc-4372-a567-0e02b2c3d479' })
	id: string;

	@ApiProperty()
	name: string;

	@ApiProperty()
	slug: string; // Slug sẽ được tạo tự động nếu không cung cấp khi tạo

	@ApiPropertyOptional()
	description?: string;

	@ApiPropertyOptional()
	imageUrl?: string;

	@ApiPropertyOptional({ description: 'ID của danh mục cha, null nếu là danh mục gốc' })
	parentCategoryId?: string | null;

	@ApiProperty({ description: 'Ngày giờ danh mục được tạo' })
	createdAt: Date;

	@ApiProperty({ description: 'Ngày giờ danh mục được cập nhật lần cuối' })
	updatedAt: Date;

	constructor(partial: Partial<CategoryDto>) {
		Object.assign(this, partial);
	}
}
