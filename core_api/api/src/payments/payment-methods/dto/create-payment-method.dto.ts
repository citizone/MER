import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
	IsBoolean,
	IsInt,
	IsNotEmpty,
	IsObject,
	IsOptional,
	IsString,
	IsUrl,
	Length,
	Matches,
	Min,
} from 'class-validator';
import { PAYMENTS } from '@common/constants/payments'; // Giả sử bạn có file này

const PM_PROPS = PAYMENTS.PAYMENTS_METHOD?.CREATE || {
	NAME_EXAMPLE: 'Thẻ Tín Dụng/Ghi Nợ',
	NAME_DESC: 'Tên hiển thị của phương thức thanh toán',
	CODE_EXAMPLE: 'CREDIT_CARD',
	CODE_DESC: 'Mã duy nhất cho phương thức thanh toán (ví dụ: CREDIT_CARD, MOMO, BANK_TRANSFER, COD). Chỉ chữ hoa, số, dấu gạch dưới.',
	DESCRIPTION_EXAMPLE: 'Chấp nhận thanh toán qua Visa, Mastercard, JCB.',
	DESCRIPTION_DESC: 'Mô tả chi tiết về phương thức thanh toán',
	LOGO_URL_EXAMPLE: 'https://example.com/logos/credit_card.png',
	LOGO_URL_DESC: 'URL đến hình ảnh logo của phương thức thanh toán',
	IS_ENABLED_EXAMPLE: true,
	IS_ENABLED_DESC: 'Trạng thái kích hoạt của phương thức thanh toán',
	SORT_ORDER_EXAMPLE: 1,
	SORT_ORDER_DESC: 'Thứ tự hiển thị của phương thức thanh toán',
	CONFIGURATION_EXAMPLE: { merchantId: 'your_merchant_id', feePercentage: 2.5 },
	CONFIGURATION_DESC: 'Cấu hình riêng cho phương thức thanh toán (ví dụ: thông tin merchant, phí).',
	INSTRUCTIONS_EXAMPLE: 'Vui lòng nhập thông tin thẻ của bạn một cách chính xác.',
	INSTRUCTIONS_DESC: 'Hướng dẫn thanh toán cho người dùng (nếu cần).',
};

export class CreatePaymentMethodDto {
	@ApiProperty({ example: PM_PROPS.NAME_EXAMPLE, description: PM_PROPS.NAME_DESC })
	@IsString()
	@IsNotEmpty()
	@Length(3, 100)
	name: string;

	@ApiProperty({ example: PM_PROPS.CODE_EXAMPLE, description: PM_PROPS.CODE_DESC })
	@IsString()
	@IsNotEmpty()
	@Length(3, 50)
	@Matches(/^[A-Z0-9_]+$/, {
		message: 'Mã phương thức thanh toán chỉ được chứa chữ hoa, số và dấu gạch dưới (_).',
	})
	code: string; // Unique code like 'CREDIT_CARD', 'MOMO_WALLET', 'COD'

	@ApiPropertyOptional({ example: PM_PROPS.DESCRIPTION_EXAMPLE, description: PM_PROPS.DESCRIPTION_DESC })
	@IsString()
	@IsOptional()
	description?: string;

	@ApiPropertyOptional({ example: PM_PROPS.LOGO_URL_EXAMPLE, description: PM_PROPS.LOGO_URL_DESC })
	@IsUrl({}, { message: 'Logo URL phải là một địa chỉ web hợp lệ.' })
	@IsOptional()
	logoUrl?: string;

	@ApiPropertyOptional({ example: PM_PROPS.INSTRUCTIONS_EXAMPLE, description: PM_PROPS.INSTRUCTIONS_DESC })
	@IsString()
	@IsOptional()
	instructions?: string; // Hướng dẫn cho người dùng khi chọn phương thức này

	@ApiPropertyOptional({
		type: 'object',
		example: PM_PROPS.CONFIGURATION_EXAMPLE,
		description: PM_PROPS.CONFIGURATION_DESC,
		additionalProperties: true,
	})
	@IsObject()
	@IsOptional()
	configuration?: Record<string, any>; // Ví dụ: { merchantId: '...', apiKey: '...' } (cẩn thận với thông tin nhạy cảm)

	@ApiPropertyOptional({ example: PM_PROPS.SORT_ORDER_EXAMPLE, description: PM_PROPS.SORT_ORDER_DESC, default: 0 })
	@IsInt()
	@Min(0)
	@IsOptional()
	sortOrder?: number = 0;

	@ApiPropertyOptional({ example: PM_PROPS.IS_ENABLED_EXAMPLE, description: PM_PROPS.IS_ENABLED_DESC, default: true })
	@IsBoolean()
	@IsOptional()
	isEnabled?: boolean = true;
}
