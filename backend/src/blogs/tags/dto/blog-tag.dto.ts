import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class BlogTagDto {
	@ApiProperty({ description: 'ID duy nhất của thẻ blog', example: 'f0e1d2c3-b4a5-6789-0123-456789abcdef' })
	id: string;

	@ApiProperty()
	name: string;

	@ApiProperty()
	slug: string;

	@ApiPropertyOptional()
	description?: string;

	@ApiProperty({ description: 'Ngày giờ thẻ được tạo' })
	createdAt: Date;

	@ApiProperty({ description: 'Ngày giờ thẻ được cập nhật lần cuối' })
	updatedAt: Date;

	constructor(partial: Partial<BlogTagDto>) {
		Object.assign(this, partial);
	}
}
