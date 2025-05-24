import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DiscountScope, DiscountType } from '@ecommerce-discounts/dto/create-discount.dto';

// DTO rút gọn cho sản phẩm và danh mục trong DiscountDto
export class DiscountProductInfoDto {
	@ApiProperty() id: string;
	@ApiProperty() name: string;
	@ApiProperty() sku: string;
}

export class DiscountCategoryInfoDto {
	@ApiProperty() id: string;
	@ApiProperty() name: string;
	@ApiProperty() slug: string;
}

export class DiscountDto {
	@ApiProperty({ description: 'ID duy nhất của chương trình giảm giá', example: 'discount-uuid-abcdef' })
	id: string;

	@ApiProperty()
	name: string;

	@ApiPropertyOptional()
	description?: string;

	@ApiProperty({ enum: DiscountType })
	type: DiscountType;

	@ApiProperty()
	value: number;

	@ApiPropertyOptional()
	maxDiscountAmount?: number;

	@ApiPropertyOptional()
	code?: string;

	@ApiProperty()
	startDate: Date;

	@ApiPropertyOptional()
	endDate?: Date;

	@ApiPropertyOptional()
	usageLimit?: number;

	@ApiPropertyOptional()
	timesUsed?: number; // Số lần đã sử dụng

	@ApiPropertyOptional()
	minimumOrderValue?: number;

	@ApiProperty({ enum: DiscountScope })
	scope: DiscountScope;

	@ApiPropertyOptional({ type: [DiscountProductInfoDto], description: 'Danh sách sản phẩm được áp dụng (nếu có)' })
	appliedProducts?: DiscountProductInfoDto[];

	@ApiPropertyOptional({ type: [DiscountCategoryInfoDto], description: 'Danh sách danh mục được áp dụng (nếu có)' })
	appliedCategories?: DiscountCategoryInfoDto[];

	@ApiProperty()
	isActive: boolean;

	@ApiProperty({ description: 'Ngày giờ tạo' })
	createdAt: Date;

	@ApiProperty({ description: 'Ngày giờ cập nhật lần cuối' })
	updatedAt: Date;

	constructor(partial: Partial<DiscountDto>) {
		Object.assign(this, partial);
	}
}
