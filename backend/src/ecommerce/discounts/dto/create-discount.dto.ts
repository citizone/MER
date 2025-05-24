import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
	IsString, IsNotEmpty, IsOptional, Length, IsNumber, Min, Max,
	IsDateString, IsEnum, IsBoolean, IsArray, IsUUID, ValidateIf, Matches, IsInt,
} from 'class-validator';
import { Type } from 'class-transformer';

export enum DiscountType {
	PERCENTAGE = 'percentage', // Giảm theo phần trăm
	FIXED_AMOUNT = 'fixed_amount', // Giảm một số tiền cố định
}

export enum DiscountScope {
	ALL_PRODUCTS = 'all_products',       // Áp dụng cho tất cả sản phẩm
	SPECIFIC_PRODUCTS = 'specific_products', // Áp dụng cho một số sản phẩm cụ thể
	SPECIFIC_CATEGORIES = 'specific_categories', // Áp dụng cho một số danh mục cụ thể
	// Có thể mở rộng: SPECIFIC_USERS, ORDER_TOTAL_ABOVE_X, etc.
}

export class CreateDiscountDto {
	@ApiProperty({ example: 'Giảm Giá Hè 2025', description: 'Tên chương trình giảm giá' })
	@IsString()
	@IsNotEmpty()
	@Length(3, 150)
	name: string;

	@ApiPropertyOptional({
		example: 'Chương trình giảm giá đặc biệt cho mùa hè.',
		description: 'Mô tả chi tiết về chương trình giảm giá',
	})
	@IsString()
	@IsOptional()
	description?: string;

	@ApiProperty({
		enum: DiscountType,
		example: DiscountType.PERCENTAGE,
		description: 'Loại giảm giá (percentage hoặc fixed_amount)',
	})
	@IsEnum(DiscountType, { message: `Loại giảm giá phải là: ${Object.values(DiscountType).join(', ')}` })
	@IsNotEmpty()
	type: DiscountType;

	@ApiProperty({
		example: 15,
		description: 'Giá trị giảm giá. Nếu type là "percentage", đây là % (ví dụ: 15 cho 15%). Nếu type là "fixed_amount", đây là số tiền giảm (ví dụ: 50000 cho 50,000 VNĐ).',
	})
	@IsNumber()
	@Min(0)
	value: number;

	@ApiPropertyOptional({
		example: 1000000,
		description: 'Số tiền giảm giá tối đa (chỉ áp dụng cho type="percentage"). Đơn vị VNĐ.',
	})
	@ValidateIf(o => o.type === DiscountType.PERCENTAGE) // Chỉ validate nếu type là percentage
	@IsNumber()
	@Min(0)
	@IsOptional()
	maxDiscountAmount?: number;

	@ApiProperty({ example: 'SUMMER2025', description: 'Mã giảm giá (nếu có). Để trống nếu áp dụng tự động.' })
	@IsString()
	@IsOptional()
	@Length(3, 50)
	@Matches(/^[A-Z0-9_]+$/, { message: 'Mã giảm giá chỉ được chứa chữ hoa, số và dấu gạch dưới (_).' })
	code?: string;

	@ApiProperty({ example: '2025-06-01T00:00:00.000Z', description: 'Ngày bắt đầu áp dụng giảm giá (ISO 8601)' })
	@IsDateString({}, { message: 'Ngày bắt đầu phải là chuỗi ngày giờ hợp lệ (ISO 8601).' })
	@IsNotEmpty()
	startDate: Date;

	@ApiPropertyOptional({
		example: '2025-08-31T23:59:59.000Z',
		description: 'Ngày kết thúc áp dụng giảm giá (ISO 8601). Để trống nếu không có ngày kết thúc.',
	})
	@IsDateString({}, { message: 'Ngày kết thúc phải là chuỗi ngày giờ hợp lệ (ISO 8601).' })
	@IsOptional()
	endDate?: Date;

	@ApiPropertyOptional({
		example: 100,
		description: 'Số lượt sử dụng tối đa cho mã giảm giá. Để trống nếu không giới hạn.',
	})
	@IsInt()
	@Min(1)
	@IsOptional()
	usageLimit?: number;

	@ApiPropertyOptional({
		example: 500000,
		description: 'Giá trị đơn hàng tối thiểu để áp dụng giảm giá (VNĐ). Để trống nếu không yêu cầu.',
	})
	@IsNumber()
	@Min(0)
	@IsOptional()
	minimumOrderValue?: number;

	@ApiProperty({
		enum: DiscountScope,
		example: DiscountScope.ALL_PRODUCTS,
		description: 'Phạm vi áp dụng của giảm giá.',
		default: DiscountScope.ALL_PRODUCTS,
	})
	@IsEnum(DiscountScope, { message: `Phạm vi áp dụng phải là: ${Object.values(DiscountScope).join(', ')}` })
	@IsOptional()
	scope?: DiscountScope = DiscountScope.ALL_PRODUCTS;

	@ApiPropertyOptional({
		type: [String],
		format: 'uuid',
		example: ['product-uuid-1', 'product-uuid-2'],
		description: 'Mảng các ID sản phẩm được áp dụng (chỉ khi scope="specific_products").',
	})
	@ValidateIf(o => o.scope === DiscountScope.SPECIFIC_PRODUCTS)
	@IsArray()
	@IsUUID('4', { each: true, message: 'Mỗi productId phải là một UUID hợp lệ.' })
	@IsNotEmpty({ message: 'productIds không được để trống khi scope là specific_products.' })
	productIds?: string[];

	@ApiPropertyOptional({
		type: [String],
		format: 'uuid',
		example: ['category-uuid-1', 'category-uuid-2'],
		description: 'Mảng các ID danh mục được áp dụng (chỉ khi scope="specific_categories").',
	})
	@ValidateIf(o => o.scope === DiscountScope.SPECIFIC_CATEGORIES)
	@IsArray()
	@IsUUID('4', { each: true, message: 'Mỗi categoryId phải là một UUID hợp lệ.' })
	@IsNotEmpty({ message: 'categoryIds không được để trống khi scope là specific_categories.' })
	categoryIds?: string[];

	@ApiPropertyOptional({
		example: true,
		description: 'Trạng thái kích hoạt của chương trình giảm giá',
		default: true,
	})
	@IsBoolean()
	@IsOptional()
	isActive?: boolean = true;
}
