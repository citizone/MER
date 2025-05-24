import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsUUID, Min } from 'class-validator';
import { DiscountType } from '@ecommerce-discounts/dto/create-discount.dto'; // Tái sử dụng enum nếu phù hợp, hoặc định nghĩa riêng


export class FlashSaleProductInputDto {
	@ApiProperty({
		description: 'ID của sản phẩm (Product ID - UUID) tham gia flash sale.',
		example: 'product-uuid-123',
	})
	@IsUUID('4', { message: 'productId phải là một UUID hợp lệ.' })
	@IsNotEmpty({ message: 'productId không được để trống.' })
	productId: string;

	@ApiProperty({
		enum: DiscountType, // Hoặc FlashSaleDiscountType nếu bạn định nghĩa riêng
		example: DiscountType.FIXED_AMOUNT, // Ví dụ: giảm 100k
		description: 'Loại giảm giá cho sản phẩm này trong flash sale (percentage, fixed_amount, hoặc fixed_price).',
	})
	@IsEnum(DiscountType, { message: `Loại giảm giá phải là một trong các giá trị hợp lệ.` }) // Sử dụng DiscountType từ module discounts
	discountType: DiscountType; // Hoặc FlashSaleDiscountType

	@ApiProperty({
		example: 100000,
		description: 'Giá trị giảm giá. Nếu type là "percentage", đây là % (ví dụ: 20 cho 20%). Nếu là "fixed_amount", đây là số tiền giảm. Nếu là "fixed_price", đây là giá bán cuối cùng.',
	})
	@IsNumber({}, { message: 'Giá trị giảm giá phải là một con số.' })
	@Min(0, { message: 'Giá trị giảm giá không được âm.' })
	discountValue: number;

	@ApiProperty({ example: 50, description: 'Số lượng sản phẩm tối đa được bán trong flash sale này.' })
	@IsInt({ message: 'Số lượng flash sale phải là số nguyên.' })
	@Min(1, { message: 'Số lượng flash sale phải ít nhất là 1.' })
	flashSaleStock: number; // Số lượng dành cho flash sale

	@ApiPropertyOptional({
		example: 2,
		description: 'Số lượng tối đa mỗi khách hàng được mua cho sản phẩm này trong flash sale.',
	})

	@IsInt()
	@Min(0)
	@IsOptional()
	static PERCENTAGE: number;

	@IsInt()
	@Min(0)
	@IsOptional()
	static FIXED_AMOUNT: number;
	maxQuantityPerUser: number;
}

// DTO cho response, có thể chứa thêm thông tin sản phẩm đã populate
export class FlashSaleProductDetailsDto extends FlashSaleProductInputDto {
	@ApiPropertyOptional({ description: 'Tên sản phẩm (được populate)' })
	productName?: string;

	@ApiPropertyOptional({ description: 'SKU sản phẩm (được populate)' })
	productSku?: string;

	@ApiPropertyOptional({ description: 'Giá gốc của sản phẩm (được populate)' })
	originalPrice?: number;

	@ApiProperty({ description: 'Giá sau khi áp dụng flash sale (tính toán)' })
	flashSalePrice: number; // Giá cuối cùng sau khi áp dụng discountValue

	@ApiProperty({ example: 10, description: 'Số lượng đã bán trong flash sale.' })
	soldQuantity: number;
}


// Có thể định nghĩa DiscountType riêng cho FlashSale nếu khác biệt
export enum FlashSaleDiscountType {
	PERCENTAGE = 'percentage',
	FIXED_AMOUNT = 'fixed_amount', // Giảm số tiền cố định trên giá gốc
	FIXED_PRICE = 'fixed_price', // Set một giá cố định cho sản phẩm trong flash sale
}