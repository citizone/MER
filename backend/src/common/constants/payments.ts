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

export enum LogLevel {
	INFO = 'info',
	WARN = 'warn',
	ERROR = 'error',
	DEBUG = 'debug',
	VERBOSE = 'verbose',
}

export const PAYMENTS = {
	PAYMENTS_TRANSACTION: {
		CREATE: {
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
		},
		UPDATE: {
			GATEWAY_TRANSACTION_ID_EXAMPLE: 'ch_1LqR45ClR4FpA2sd_updated',
			GATEWAY_TRANSACTION_ID_DESC: 'Cập nhật ID giao dịch từ cổng thanh toán.',
			STATUS_EXAMPLE: TransactionStatus.SUCCESSFUL,
			STATUS_DESC: 'Cập nhật trạng thái của giao dịch.',
			DESCRIPTION_EXAMPLE: 'Thanh toán thành công cho đơn hàng #ORDER-123',
			DESCRIPTION_DESC: 'Cập nhật mô tả hoặc ghi chú.',
			METADATA_EXAMPLE: { charge_details: '...', customer_ip: '127.0.0.1' },
			METADATA_DESC: 'Cập nhật dữ liệu meta.',
		},
		DTO: {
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
		},
		USER_INFO: {
			ID_DESC: 'ID của người dùng',
			NAME_DESC: 'Tên người dùng',
			EMAIL_DESC: 'Email người dùng',
		},
		ORDER_INFO: {
			ID_DESC: 'ID của đơn hàng',
			ORDER_CODE_DESC: 'Mã đơn hàng',
		},
	},
	PAYMENTS_METHOD: {
		CREATE: {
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
		},
	},
	PAYMENTS_LOG: {
		CREATE: {
			TRANSACTION_ID_EXAMPLE: 'trans-uuid-abcdef',
			TRANSACTION_ID_DESC: 'ID của giao dịch (Transaction ID - UUID) liên quan đến log này (nếu có).',
			LEVEL_EXAMPLE: LogLevel.INFO,
			LEVEL_DESC: 'Cấp độ của log (ví dụ: info, error, warn).',
			MESSAGE_EXAMPLE: 'Payment gateway request sent.',
			MESSAGE_DESC: 'Nội dung chính của log.',
			CONTEXT_EXAMPLE: 'StripeIntegrationService',
			CONTEXT_DESC: 'Ngữ cảnh hoặc module/service tạo ra log này.',
			REQUEST_PAYLOAD_EXAMPLE: { amount: 1000, currency: 'VND' },
			REQUEST_PAYLOAD_DESC: 'Dữ liệu request gửi đến cổng thanh toán hoặc service khác (nếu có).',
			RESPONSE_PAYLOAD_EXAMPLE: { success: true, transactionId: 'ch_123' },
			RESPONSE_PAYLOAD_DESC: 'Dữ liệu response nhận được (nếu có).',
			ERROR_DETAILS_EXAMPLE: { stack: 'Error stack trace...', code: 'card_declined' },
			ERROR_DETAILS_DESC: 'Chi tiết lỗi (nếu log này là một lỗi).',
		},
	},
};
