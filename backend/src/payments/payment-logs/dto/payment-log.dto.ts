import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LogLevel } from '@payments-logs/dto/create-payment-log.dto';

// import { TransactionDto } from '../../transactions/dto/transaction.dto'; // Nếu muốn populate thông tin transaction

export class PaymentLogDto {
	@ApiProperty({ description: 'ID duy nhất của log', example: 'log-uuid-abcdef' })
	id: string;

	@ApiPropertyOptional({ description: 'ID của giao dịch liên quan (nếu có)' })
	transactionId?: string;

	// @ApiPropertyOptional({ type: () => TransactionDto, description: 'Thông tin giao dịch liên quan (nếu populate)'})
	// transaction?: TransactionDto;

	@ApiProperty({ enum: LogLevel, description: 'Cấp độ log' })
	level: LogLevel;

	@ApiProperty({ description: 'Nội dung log' })
	message: string;

	@ApiPropertyOptional({ description: 'Ngữ cảnh của log' })
	context?: string;

	@ApiPropertyOptional({ type: 'object', description: 'Dữ liệu request (nếu có)', additionalProperties: true })
	requestPayload?: Record<string, any>;

	@ApiPropertyOptional({ type: 'object', description: 'Dữ liệu response (nếu có)', additionalProperties: true })
	responsePayload?: Record<string, any>;

	@ApiPropertyOptional({ type: 'object', description: 'Chi tiết lỗi (nếu có)', additionalProperties: true })
	errorDetails?: Record<string, any>;

	@ApiProperty({ description: 'Thời gian log được tạo' })
	timestamp: Date; // Sẽ là createdAt

	constructor(partial: Partial<PaymentLogDto>) {
		Object.assign(this, partial);
		this.timestamp = partial.timestamp || new Date(); // Đảm bảo timestamp luôn có
	}
}