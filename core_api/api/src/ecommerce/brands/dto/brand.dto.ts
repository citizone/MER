import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class BrandDto {
	@ApiProperty({ description: 'ID duy nhất của thương hiệu', example: 'brand-uuid-12345' })
	id: string;

	@ApiProperty({ example: 'Apple' })
	name: string;

	@ApiProperty({ example: 'apple' })
	slug: string;

	@ApiPropertyOptional({ example: 'Các sản phẩm công nghệ cao cấp từ Apple.' })
	description?: string;

	@ApiPropertyOptional({ example: 'https://example.com/logos/apple.png' })
	logoUrl?: string;

	@ApiPropertyOptional({ example: 'https://www.apple.com' })
	websiteUrl?: string;

	@ApiPropertyOptional({ example: 'USA' })
	countryOfOrigin?: string;

	@ApiProperty()
	isActive: boolean;

	@ApiProperty({ description: 'Ngày giờ thương hiệu được tạo' })
	createdAt: Date;

	@ApiProperty({ description: 'Ngày giờ thương hiệu được cập nhật lần cuối' })
	updatedAt: Date;

	constructor(partial: Partial<BrandDto>) {
		Object.assign(this, partial);
	}
}
