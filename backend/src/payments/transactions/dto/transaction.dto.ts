import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TransactionStatus, TransactionType } from '@payments-transaction/dto/create-transaction.dto';
import { PAYMENTS } from '@common/constants/payments'; // Giả sử bạn có file này

const TRANS_ORDER_INFO_PROPS = PAYMENTS.PAYMENTS_TRANSACTION?.ORDER_INFO || {
	ID_DESC: 'ID của đơn hàng',
	ORDER_CODE_DESC: 'Mã đơn hàng',
};
const TRANS_USER_INFO_PROPS = PAYMENTS.PAYMENTS_TRANSACTION?.USER_INFO || {
	ID_DESC: 'ID của người dùng',
	NAME_DESC: 'Tên người dùng',
	EMAIL_DESC: 'Email người dùng',
};
const TRANS_DTO_PROPS = PAYMENTS.PAYMENTS_TRANSACTION?.DTO || {
	ID_DESC: 'ID duy nhất của giao dịch', ID_EXAMPLE: 'trans-uuid-abcdef',
	ORDER_DESC: 'Thông tin đơn hàng liên quan (nếu có)',
	USER_DESC: 'Thông tin người dùng thực hiện giao dịch (nếu có)',
	INVOICE_ID_DESC: 'ID hóa đơn liên quan (nếu có)',
	AMOUNT_DESC: 'Số tiền giao dịch', AMOUNT_EXAMPLE: 250000,
	CURRENCY_DESC: 'Đơn vị tiền tệ', CURRENCY_EXAMPLE: 'VND',
	PAYMENT_METHOD_DESC: 'Phương thức thanh toán', PAYMENT_METHOD_EXAMPLE: 'Credit Card',
	GATEWAY_ID_DESC: 'ID giao dịch từ cổng thanh toán', GATEWAY_ID_EXAMPLE: 'stripe_ch_123',
	STATUS_DESC: 'Trạng thái giao dịch',
	TYPE_DESC: 'Loại giao dịch',
	DESCRIPTION_DESC: 'Mô tả giao dịch', DESCRIPTION_EXAMPLE: 'Thanh toán đơn hàng XYZ',
	METADATA_DESC: 'Dữ liệu meta bổ sung', METADATA_EXAMPLE: { raw_response: '...', user_agent: '...' },
	CREATED_AT_DESC: 'Ngày giờ giao dịch được tạo',
	UPDATED_AT_DESC: 'Ngày giờ giao dịch được cập nhật lần cuối',
};

// DTOs rút gọn cho các thực thể liên quan (nếu muốn populate)
export class TransactionOrderInfoDto {
	@ApiProperty() id: string;
	@ApiProperty() orderCode: string; // Ví dụ: mã đơn hàng
}

export class TransactionUserInfo {
	@ApiProperty() id: string;
	@ApiProperty() name: string;
	@ApiProperty() email: string;
}

export class TransactionDto {
	@ApiProperty({ description: 'ID duy nhất của giao dịch', example: 'trans-uuid-abcdef' })
	id: string;

	@ApiPropertyOptional({ type: () => TransactionOrderInfoDto, description: 'Thông tin đơn hàng liên quan (nếu có)' })
	order?: TransactionOrderInfoDto; // Hoặc chỉ orderId: string;

	@ApiPropertyOptional({
		type: () => TransactionUserInfo,
		description: 'Thông tin người dùng thực hiện giao dịch (nếu có)',
	})
	user?: TransactionUserInfo; // Hoặc chỉ userId: string;

	@ApiPropertyOptional({ description: 'ID hóa đơn liên quan (nếu có)' })
	invoiceId?: string;

	@ApiProperty()
	amount: number;

	@ApiProperty()
	currency: string;

	@ApiProperty()
	paymentMethod: string;

	@ApiPropertyOptional()
	gatewayTransactionId?: string;

	@ApiProperty({ enum: TransactionStatus })
	status: TransactionStatus;

	@ApiProperty({ enum: TransactionType })
	type: TransactionType;

	@ApiPropertyOptional()
	description?: string;

	@ApiPropertyOptional({
		type: 'object',
		description: TRANS_DTO_PROPS.METADATA_DESC,
		example: TRANS_DTO_PROPS.METADATA_EXAMPLE,
		additionalProperties: true, // <<< THÊM DÒNG NÀY
	})
	metadata?: Record<string, any>;

	@ApiProperty({ description: 'Ngày giờ giao dịch được tạo' })
	createdAt: Date;

	@ApiProperty({ description: 'Ngày giờ giao dịch được cập nhật lần cuối' })
	updatedAt: Date;

	constructor(partial: Partial<TransactionDto>) {
		Object.assign(this, partial);
	}
}
