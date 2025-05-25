import { CreatePaymentLogDto, LogLevel } from '@payments-logs/dto/create-payment-log.dto';

/**
 * LƯU Ý:
 * - transactionId: Nên là UUID thực tế của giao dịch đã được seed.
 * Trong seeder, bạn sẽ cần lấy ID này từ TransactionsService hoặc từ defaultTransactionsData
 * (nếu bạn dùng một định danh tạm thời trong defaultTransactionsData rồi resolve sau).
 *
 * Ở đây, tôi sẽ dùng một vài transactionId placeholder.
 */
export const defaultPaymentLogsData: CreatePaymentLogDto[] = [
	{
		transactionId: 'trans-uuid-abcdef', // ID của một giao dịch đã seed trước đó
		level: LogLevel.INFO,
		message: 'Khởi tạo yêu cầu thanh toán Momo.',
		context: 'MomoPaymentGateway',
		requestPayload: { amount: 499000, orderInfo: 'Thanh toan don hang XYZ' },
	},
	{
		transactionId: 'trans-uuid-abcdef',
		level: LogLevel.INFO,
		message: 'Nhận phản hồi thành công từ Momo.',
		context: 'MomoPaymentGateway',
		responsePayload: { resultCode: 0, message: 'Success', transId: 'momo_trans_789xyz123' },
	},
	{
		transactionId: 'trans-uuid-ghijkl', // ID của một giao dịch khác
		level: LogLevel.ERROR,
		message: 'Thanh toán Stripe thất bại.',
		context: 'StripePaymentGateway',
		requestPayload: { amount: 199000, currency: 'VND', cardToken: 'tok_xxxx' },
		responsePayload: { error: { type: 'card_error', code: 'card_declined', message: 'Your card was declined.' } },
		errorDetails: { card_last4: '1234', decline_code: 'generic_decline' },
	},
	{
		level: LogLevel.WARN,
		message: 'Cổng thanh toán VNPay tạm thời không khả dụng.',
		context: 'PaymentSchedulerService',
		errorDetails: { status_code: 503 },
	},
	{
		transactionId: 'trans-uuid-mnopqr',
		level: LogLevel.DEBUG,
		message: 'Webhook ZaloPay IPN received.',
		context: 'ZaloPayWebhookController',
		requestPayload: { data: '<xml>...</xml>', mac: '...' },
	},
];
