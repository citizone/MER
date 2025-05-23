import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TagDto {
	@ApiProperty({ description: 'ID duy nhất của thẻ', example: 'tag-uuid-12345' })
	id: string;

	@ApiProperty({ example: 'Hàng Mới Về' })
	name: string;

	@ApiProperty({ example: 'hang-moi-ve' })
	slug: string;

	@ApiPropertyOptional({ example: 'Các sản phẩm mới được cập nhật trong tuần này.' })
	description?: string;

	@ApiProperty({ description: 'Ngày giờ thẻ được tạo' })
	createdAt: Date;

	@ApiProperty({ description: 'Ngày giờ thẻ được cập nhật lần cuối' })
	updatedAt: Date;

	constructor(partial: Partial<TagDto>) {
		Object.assign(this, partial);
	}
}
