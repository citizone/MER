import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// DTO rút gọn cho sản phẩm trong PriceDto
export class PriceProductInfoDto {
	@ApiProperty()
	id: string;
	@ApiProperty()
	name: string;
	@ApiProperty()
	sku: string;
}

export class PriceDto {
	@ApiProperty({ description: 'ID duy nhất của bản ghi giá', example: 'price-uuid-abcdef' })
	id: string;

	@ApiProperty({ type: () => PriceProductInfoDto, description: 'Thông tin sản phẩm áp dụng giá này' })
	product: PriceProductInfoDto; // Hoặc chỉ productId: string;

	@ApiProperty()
	price: number;

	@ApiProperty()
	currency: string;

	@ApiProperty()
	priceListName: string;

	@ApiPropertyOptional()
	startDate?: Date;

	@ApiPropertyOptional()
	endDate?: Date;

	@ApiPropertyOptional()
	priority?: number;

	@ApiProperty()
	isActive: boolean;

	@ApiProperty({ description: 'Ngày giờ tạo' })
	createdAt: Date;

	@ApiProperty({ description: 'Ngày giờ cập nhật lần cuối' })
	updatedAt: Date;
	productId: string;

	constructor(partial: Partial<PriceDto>) {
		Object.assign(this, partial);
	}
}
