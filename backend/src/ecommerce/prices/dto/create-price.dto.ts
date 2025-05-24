import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
	IsBoolean,
	IsDateString,
	IsInt,
	IsNotEmpty,
	IsNumber,
	IsOptional,
	IsString,
	IsUUID,
	Length,
	Matches,
	Min,
} from 'class-validator';
import { DTO_API_PROPERTIES } from '@common/constants/products.constants'; // Giả sử bạn có file này

const PRICE_PROPS = DTO_API_PROPERTIES.ECOMMERCE_PRICE?.CREATE || {
	PRODUCT_ID_EXAMPLE: 'product-uuid-12345',
	PRODUCT_ID_DESC: 'ID của sản phẩm (Product ID - UUID) mà giá này áp dụng cho.',
	PRICE_EXAMPLE: 250000,
	PRICE_DESC: 'Giá trị tiền tệ của mức giá này.',
	CURRENCY_EXAMPLE: 'VND',
	CURRENCY_DESC: 'Đơn vị tiền tệ (mặc định: VND).',
	PRICE_LIST_NAME_EXAMPLE: 'Giá bán lẻ hè 2025',
	PRICE_LIST_NAME_DESC: 'Tên của bảng giá hoặc loại giá (ví dụ: "Giá bán lẻ", "Giá khuyến mãi", "Giá VIP").',
	START_DATE_EXAMPLE: '2025-06-01T00:00:00.000Z',
	START_DATE_DESC: 'Ngày bắt đầu hiệu lực của mức giá này (ISO 8601).',
	END_DATE_EXAMPLE: '2025-08-31T23:59:59.000Z',
	END_DATE_DESC: 'Ngày kết thúc hiệu lực của mức giá này (ISO 8601). Để trống nếu không có ngày kết thúc.',
	IS_ACTIVE_EXAMPLE: true,
	IS_ACTIVE_DESC: 'Trạng thái kích hoạt của mức giá này.',
	PRIORITY_EXAMPLE: 1,
	PRIORITY_DESC: 'Độ ưu tiên của mức giá (số nhỏ hơn ưu tiên cao hơn, dùng để giải quyết xung đột nếu nhiều giá cùng áp dụng).',
};

export class CreatePriceDto {
	@ApiProperty({ example: PRICE_PROPS.PRODUCT_ID_EXAMPLE, description: PRICE_PROPS.PRODUCT_ID_DESC })
	@IsUUID('4', { message: 'productId phải là một UUID hợp lệ phiên bản 4.' })
	@IsNotEmpty({ message: 'productId không được để trống.' })
	productId: string;

	@ApiProperty({ example: PRICE_PROPS.PRICE_EXAMPLE, description: PRICE_PROPS.PRICE_DESC })
	@IsNumber({}, { message: 'Giá phải là một con số.' })
	@Min(0, { message: 'Giá không được âm.' })
	price: number;

	@ApiPropertyOptional({
		example: PRICE_PROPS.CURRENCY_EXAMPLE,
		description: PRICE_PROPS.CURRENCY_DESC,
		default: 'VND',
	})
	@IsString()
	@IsOptional()
	@Length(3, 3, { message: 'Đơn vị tiền tệ phải là mã 3 ký tự (ví dụ: VND).' })
	@Matches(/^[A-Z]{3}$/, { message: 'Đơn vị tiền tệ phải là 3 chữ cái viết hoa.' })
	currency?: string = 'VND';

	@ApiProperty({ example: PRICE_PROPS.PRICE_LIST_NAME_EXAMPLE, description: PRICE_PROPS.PRICE_LIST_NAME_DESC })
	@IsString()
	@IsNotEmpty({ message: 'Tên bảng giá không được để trống.' })
	@Length(3, 100)
	priceListName: string; // Ví dụ: "Base Price", "Sale Price", "VIP Price"

	@ApiPropertyOptional({ example: PRICE_PROPS.START_DATE_EXAMPLE, description: PRICE_PROPS.START_DATE_DESC })
	@IsDateString({}, { message: 'Ngày bắt đầu phải là chuỗi ngày giờ hợp lệ (ISO 8601).' })
	@IsOptional()
	startDate?: Date;

	@ApiPropertyOptional({ example: PRICE_PROPS.END_DATE_EXAMPLE, description: PRICE_PROPS.END_DATE_DESC })
	@IsDateString({}, { message: 'Ngày kết thúc phải là chuỗi ngày giờ hợp lệ (ISO 8601).' })
	@IsOptional()
	endDate?: Date;

	@ApiPropertyOptional({ example: PRICE_PROPS.PRIORITY_EXAMPLE, description: PRICE_PROPS.PRIORITY_DESC, default: 0 })
	@IsInt({ message: 'Độ ưu tiên phải là số nguyên.' })
	@Min(0)
	@IsOptional()
	priority?: number = 0; // 0 là ưu tiên cao nhất

	@ApiPropertyOptional({
		example: PRICE_PROPS.IS_ACTIVE_EXAMPLE,
		description: PRICE_PROPS.IS_ACTIVE_DESC,
		default: true,
	})
	@IsBoolean()
	@IsOptional()
	isActive?: boolean = true;
}

export class DiscountType {
}