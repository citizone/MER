import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FlashSaleProductDetailsDto } from '@ecommerce-flash-sales/dto/flash-sale-product.dto';
import { DiscountType } from '@ecommerce-discounts/dto/create-discount.dto';

export class FlashSaleDto {
	@ApiProperty({ description: 'ID duy nhất của sự kiện flash sale', example: 'fs-uuid-abcdef' })
	id: string;

	@ApiProperty()
	name: string;

	@ApiPropertyOptional()
	description?: string;

	@ApiProperty()
	startDate: Date;

	@ApiProperty()
	endDate: Date;

	@ApiProperty()
	isActive: boolean;

	@ApiProperty({ type: [FlashSaleProductDetailsDto], description: 'Danh sách các sản phẩm và chi tiết giảm giá trong flash sale' })
	products: FlashSaleProductDetailsDto[];

	@ApiProperty({ description: 'Ngày giờ tạo' })
	createdAt: Date;

	@ApiProperty({ description: 'Ngày giờ cập nhật lần cuối' })
	updatedAt: Date;

	constructor(partial: {
		id: string;
		name: string;
		description?: string;
		startDate: Date;
		endDate: Date;
		isActive: boolean;
		products: Awaited<{
			productId: string;
			discountType: DiscountType;
			discountValue: number;
			flashSaleStock: number;
			maxQuantityPerUser?: number;
			soldQuantity: number;
			productName: string;
			productSku: string;
			originalPrice: number;
			flashSalePrice: number
		}>[];
		createdAt: Date;
		updatedAt: Date
	}) {
		Object.assign(this, partial);
	}
}
