import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AttributeDto {
	@ApiProperty({ description: 'ID duy nhất của thuộc tính', example: 'b1c2d3e4-f5g6-7890-1234-567890abcdef' })
	id: string;

	@ApiProperty()
	name: string;

	@ApiProperty()
	key: string;

	@ApiPropertyOptional()
	description?: string;

	// @ApiPropertyOptional()
	// valueType?: string;

	@ApiProperty({ description: 'Ngày giờ thuộc tính được tạo' })
	createdAt: Date;

	@ApiProperty({ description: 'Ngày giờ thuộc tính được cập nhật lần cuối' })
	updatedAt: Date;

	constructor(partial: Partial<AttributeDto>) {
		Object.assign(this, partial);
	}
}
