import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
	IsEnum,
	IsNotEmpty,
	IsNumber,
	IsObject,
	IsOptional,
	IsString,
	IsUUID,
	Length,
	Matches,
	Min,
} from 'class-validator';
import { PAYMENTS } from '@common/constants/payments'; // Giả sử bạn có file này

export enum TransactionStatus {
	PENDING = 'pending',       // Đang chờ xử lý (ví dụ: chờ xác nhận từ cổng thanh toán)
	SUCCESSFUL = 'successful',   // Thành công
	FAILED = 'failed',         // Thất bại
	CANCELLED = 'cancelled',   // Bị hủy bởi người dùng hoặc hệ thống
	REFUNDED = 'refunded',     // Đã hoàn tiền (toàn bộ hoặc một phần)
	PARTIALLY_REFUNDED = 'partially_refunded', // Đã hoàn tiền một phần
}

export enum TransactionType {
	PAYMENT = 'payment',       // Giao dịch thanh toán cho đơn hàng
	REFUND = 'refund',         // Giao dịch hoàn tiền
	PAYOUT = 'payout',         // Giao dịch chi trả (ví dụ: cho nhà cung cấp)
	ADJUSTMENT = 'adjustment', // Giao dịch điều chỉnh
}

const TRANS_PROPS = PAYMENTS.PAYMENTS_TRANSACTION?.CREATE || {
	ORDER_ID_EXAMPLE: 'order-uuid-123',
	ORDER_ID_DESC: 'ID của đơn hàng (Order ID - UUID) liên quan đến giao dịch này (nếu có).',
	INVOICE_ID_EXAMPLE: 'invoice-uuid-456',
	INVOICE_ID_DESC: 'ID của hóa đơn (Invoice ID - UUID) liên quan đến giao dịch này (nếu có).',
	USER_ID_EXAMPLE: 'user-uuid-789',
	USER_ID_DESC: 'ID của người dùng/khách hàng thực hiện giao dịch (User ID - UUID).',
	AMOUNT_EXAMPLE: 250000,
	AMOUNT_DESC: 'Số tiền của giao dịch.',
	CURRENCY_EXAMPLE: 'VND',
	CURRENCY_DESC: 'Đơn vị tiền tệ (mặc định: VND).',
	PAYMENT_METHOD_EXAMPLE: 'Credit Card',
	PAYMENT_METHOD_DESC: 'Phương thức thanh toán được sử dụng (ví dụ: "Credit Card", "Momo", "Bank Transfer").',
	GATEWAY_TRANSACTION_ID_EXAMPLE: 'ch_1LqR45ClR4FpA2sd123abc',
	GATEWAY_TRANSACTION_ID_DESC: 'ID giao dịch từ cổng thanh toán (ví dụ: Stripe, PayPal).',
	STATUS_EXAMPLE: TransactionStatus.PENDING,
	STATUS_DESC: 'Trạng thái hiện tại của giao dịch.',
	TYPE_EXAMPLE: TransactionType.PAYMENT,
	TYPE_DESC: 'Loại giao dịch.',
	DESCRIPTION_EXAMPLE: 'Thanh toán cho đơn hàng #ORDER-123',
	DESCRIPTION_DESC: 'Mô tả hoặc ghi chú cho giao dịch.',
	METADATA_EXAMPLE: { customer_ip: '127.0.0.1', payment_intent_id: 'pi_123' },
	METADATA_DESC: 'Dữ liệu meta bổ sung từ cổng thanh toán hoặc hệ thống.',
};

export class CreateTransactionDto {
	@ApiPropertyOptional({ example: TRANS_PROPS.ORDER_ID_EXAMPLE, description: TRANS_PROPS.ORDER_ID_DESC })
	@IsUUID('4', { message: 'orderId phải là một UUID hợp lệ.' })
	@IsOptional()
	orderId?: string;

	@ApiPropertyOptional({ example: TRANS_PROPS.INVOICE_ID_EXAMPLE, description: TRANS_PROPS.INVOICE_ID_DESC })
	@IsUUID('4', { message: 'invoiceId phải là một UUID hợp lệ.' })
	@IsOptional()
	invoiceId?: string;

	@ApiPropertyOptional({ example: TRANS_PROPS.USER_ID_EXAMPLE, description: TRANS_PROPS.USER_ID_DESC })
	@IsUUID('4', { message: 'userId phải là một UUID hợp lệ.' })
	@IsOptional() // Có thể là giao dịch hệ thống không gắn với user cụ thể
	userId?: string;

	@ApiProperty({ example: TRANS_PROPS.AMOUNT_EXAMPLE, description: TRANS_PROPS.AMOUNT_DESC })
	@IsNumber({}, { message: 'Số tiền phải là một con số.' })
	@Min(0, { message: 'Số tiền không được âm.' }) // Cho phép giao dịch 0 đồng (ví dụ: xác thực thẻ)
	amount: number;

	@ApiProperty({ example: TRANS_PROPS.CURRENCY_EXAMPLE, description: TRANS_PROPS.CURRENCY_DESC, default: 'VND' })
	@IsString()
	@IsNotEmpty()
	@Length(3, 3, { message: 'Đơn vị tiền tệ phải là mã 3 ký tự.' })
	@Matches(/^[A-Z]{3}$/, { message: 'Đơn vị tiền tệ phải là 3 chữ cái viết hoa.' })
	currency: string = 'VND';

	@ApiProperty({ example: TRANS_PROPS.PAYMENT_METHOD_EXAMPLE, description: TRANS_PROPS.PAYMENT_METHOD_DESC })
	@IsString()
	@IsNotEmpty()
	@Length(3, 50)
	paymentMethod: string;

	@ApiPropertyOptional({
		example: TRANS_PROPS.GATEWAY_TRANSACTION_ID_EXAMPLE,
		description: TRANS_PROPS.GATEWAY_TRANSACTION_ID_DESC,
	})
	@IsString()
	@IsOptional()
	@Length(1, 255)
	gatewayTransactionId?: string; // ID từ cổng thanh toán

	@ApiProperty({
		enum: TransactionStatus,
		example: TRANS_PROPS.STATUS_EXAMPLE,
		description: TRANS_PROPS.STATUS_DESC,
		default: TransactionStatus.PENDING,
	})
	@IsEnum(TransactionStatus, { message: `Trạng thái giao dịch phải là một trong các giá trị hợp lệ.` })
	@IsNotEmpty()
	status: TransactionStatus;

	@ApiProperty({
		enum: TransactionType,
		example: TRANS_PROPS.TYPE_EXAMPLE,
		description: TRANS_PROPS.TYPE_DESC,
		default: TransactionType.PAYMENT,
	})
	@IsEnum(TransactionType, { message: `Loại giao dịch phải là một trong các giá trị hợp lệ.` })
	@IsNotEmpty()
	type: TransactionType;

	@ApiPropertyOptional({ example: TRANS_PROPS.DESCRIPTION_EXAMPLE, description: TRANS_PROPS.DESCRIPTION_DESC })
	@IsString()
	@IsOptional()
	description?: string;

	@ApiPropertyOptional({
		type: 'object',
		example: TRANS_PROPS.METADATA_EXAMPLE,
		description: TRANS_PROPS.METADATA_DESC,
		additionalProperties: true, // <<< THÊM DÒNG NÀY
	})
	@IsObject()
	@IsOptional()
	metadata?: Record<string, any>;
}
