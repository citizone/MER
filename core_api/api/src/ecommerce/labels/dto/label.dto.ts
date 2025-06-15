import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LabelDto {
	@ApiProperty({ description: 'ID duy nhất của nhãn', example: 'label-uuid-12345' })
	id: string;

	@ApiProperty({ example: 'Hàng Mới Về' })
	name: string;

	@ApiProperty({ example: 'hang-moi-ve' })
	slug: string;

	@ApiPropertyOptional({ example: 'Đánh dấu các sản phẩm mới được nhập kho.' })
	description?: string;

	@ApiPropertyOptional({ example: '#4CAF50' })
	color?: string;

	@ApiPropertyOptional({ example: 'fa-star' })
	icon?: string;

	@ApiProperty()
	isActive: boolean;

	@ApiProperty({ description: 'Ngày giờ nhãn được tạo' })
	createdAt: Date;

	@ApiProperty({ description: 'Ngày giờ nhãn được cập nhật lần cuối' })
	updatedAt: Date;

	constructor(partial: Partial<LabelDto>) {
		Object.assign(this, partial);
	}
}
