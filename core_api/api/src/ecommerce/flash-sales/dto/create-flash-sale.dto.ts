import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
	ArrayMinSize,
	IsArray,
	IsBoolean,
	IsDateString,
	IsEnum,
	IsInt,
	IsNotEmpty,
	IsNumber,
	IsOptional,
	IsString,
	IsUUID,
	Length,
	Min,
	ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { FlashSaleProductInputDto } from '@ecommerce-flash-sales/dto/flash-sale-product.dto';
import { DiscountType } from '@ecommerce-discounts/dto/create-discount.dto';
import { DTO_API_PROPERTIES } from '@common/constants/products.constants';

const FS_PROPS = DTO_API_PROPERTIES.ECOMMERCE_FLASH_SALE?.CREATE || {
	NAME_EXAMPLE: 'Flash Sale Giữa Tháng 6',
	NAME_DESC: 'Tên của sự kiện flash sale',
	DESC_EXAMPLE: 'Đại tiệc giảm giá giữa tháng 6 với hàng ngàn sản phẩm hot.',
	DESC_DESC: 'Mô tả chi tiết về sự kiện flash sale',
	START_DATE_EXAMPLE: '2025-06-15T10:00:00.000Z',
	START_DATE_DESC: 'Ngày giờ bắt đầu flash sale (ISO 8601)',
	END_DATE_EXAMPLE: '2025-06-15T14:00:00.000Z',
	END_DATE_DESC: 'Ngày giờ kết thúc flash sale (ISO 8601)',
	IS_ACTIVE_EXAMPLE: true,
	IS_ACTIVE_DESC: 'Trạng thái kích hoạt của flash sale (Admin có thể bật/tắt)',
	PRODUCTS_DESC: 'Danh sách các sản phẩm tham gia flash sale cùng với chi tiết giảm giá của chúng.',
};

export class CreateFlashSaleDto {
	@ApiProperty({ example: FS_PROPS.NAME_EXAMPLE, description: FS_PROPS.NAME_DESC })
	@IsString()
	@IsNotEmpty()
	@Length(5, 200)
	name: string;

	@ApiPropertyOptional({ example: FS_PROPS.DESC_EXAMPLE, description: FS_PROPS.DESC_DESC })
	@IsString()
	@IsOptional()
	description?: string;

	@ApiProperty({ example: FS_PROPS.START_DATE_EXAMPLE, description: FS_PROPS.START_DATE_DESC })
	@IsDateString({}, { message: 'Ngày bắt đầu phải là chuỗi ngày giờ hợp lệ (ISO 8601).' })
	@IsNotEmpty()
	startDate: Date;

	@ApiProperty({ example: FS_PROPS.END_DATE_EXAMPLE, description: FS_PROPS.END_DATE_DESC })
	@IsDateString({}, { message: 'Ngày kết thúc phải là chuỗi ngày giờ hợp lệ (ISO 8601).' })
	@IsNotEmpty()
	endDate: Date;

	@ApiPropertyOptional({ example: FS_PROPS.IS_ACTIVE_EXAMPLE, description: FS_PROPS.IS_ACTIVE_DESC, default: false })
	@IsBoolean()
	@IsOptional()
	isActive?: boolean = false; // Mặc định là chưa active, admin sẽ bật sau

	@ApiProperty({ type: [FlashSaleProductInputDto], description: FS_PROPS.PRODUCTS_DESC })
	@IsArray()
	@ValidateNested({ each: true })
	@ArrayMinSize(1, { message: 'Flash sale phải có ít nhất một sản phẩm.' })
	@Type(() => FlashSaleProductInputDto)
	products: FlashSaleProductInputDto[];
}


export class FlashSaleDiscountType {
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
	static PERCENTAGE: DiscountType;

	@IsInt()
	@Min(0)
	@IsOptional()
	static FIXED_AMOUNT: DiscountType;
}

class FlashSaleDiscountTypeImpl extends FlashSaleDiscountType {
}

// Define a clear interface for the items within productsInput for seeding purposes
interface ProductInputForFlashSaleSeed {
	productSku: string;
	discountType: DiscountType; // Using the enum imported in this file
	discountValue: number;
	flashSaleStock: number;
	maxQuantityPerUser?: number;
}