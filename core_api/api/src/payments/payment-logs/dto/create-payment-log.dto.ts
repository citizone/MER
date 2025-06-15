import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsObject, IsOptional, IsString, IsUUID, Length } from 'class-validator';
import { PAYMENTS } from '@common/constants/payments'; // Giả sử bạn có file này

export enum LogLevel {
	INFO = 'info',
	WARN = 'warn',
	ERROR = 'error',
	DEBUG = 'debug',
	VERBOSE = 'verbose',
}

const LOG_PROPS = PAYMENTS.PAYMENTS_LOG?.CREATE || {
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
};

export class CreatePaymentLogDto {
	@ApiPropertyOptional({ example: LOG_PROPS.TRANSACTION_ID_EXAMPLE, description: LOG_PROPS.TRANSACTION_ID_DESC })
	@IsUUID('4', { message: 'transactionId phải là một UUID hợp lệ.' })
	@IsOptional()
	transactionId?: string;

	@ApiProperty({
		enum: LogLevel,
		example: LOG_PROPS.LEVEL_EXAMPLE,
		description: LOG_PROPS.LEVEL_DESC,
		default: LogLevel.INFO,
	})
	@IsEnum(LogLevel, { message: `Cấp độ log phải là một trong các giá trị hợp lệ.` })
	@IsNotEmpty()
	level: LogLevel = LogLevel.INFO;

	@ApiProperty({ example: LOG_PROPS.MESSAGE_EXAMPLE, description: LOG_PROPS.MESSAGE_DESC })
	@IsString()
	@IsNotEmpty()
	message: string;

	@ApiPropertyOptional({ example: LOG_PROPS.CONTEXT_EXAMPLE, description: LOG_PROPS.CONTEXT_DESC })
	@IsString()
	@IsOptional()
	@Length(1, 100)
	context?: string; // Ví dụ: 'StripeService', 'MomoController', 'OrderProcessing'

	@ApiPropertyOptional({
		type: 'object',
		example: LOG_PROPS.REQUEST_PAYLOAD_EXAMPLE,
		description: LOG_PROPS.REQUEST_PAYLOAD_DESC,
		additionalProperties: true,
	})
	@IsObject()
	@IsOptional()
	requestPayload?: Record<string, any>;

	@ApiPropertyOptional({
		type: 'object',
		example: LOG_PROPS.RESPONSE_PAYLOAD_EXAMPLE,
		description: LOG_PROPS.RESPONSE_PAYLOAD_DESC,
		additionalProperties: true,
	})
	@IsObject()
	@IsOptional()
	responsePayload?: Record<string, any>;

	@ApiPropertyOptional({
		type: 'object',
		example: LOG_PROPS.ERROR_DETAILS_EXAMPLE,
		description: LOG_PROPS.ERROR_DETAILS_DESC,
		additionalProperties: true,
	})
	@IsObject()
	@IsOptional()
	errorDetails?: Record<string, any>; // Stack trace, error code, etc.
}
