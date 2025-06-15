import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { CreatePaymentLogDto, LogLevel } from '@payments-logs/dto/create-payment-log.dto';
import { PaymentLogDto } from '@payments-logs/dto/payment-log.dto';
import { PaginatedPaymentLogResponseDto } from '@payments-logs/dto/paginated-payment-log-response.dto';
// import { TransactionsService } from '../transactions/transactions.service'; // Nếu cần populate transaction info
import { v4 as uuidv4 } from 'uuid';

interface PaymentLog {
	id: string;
	transactionId?: string;
	level: LogLevel;
	message: string;
	context?: string;
	requestPayload?: Record<string, any>;
	responsePayload?: Record<string, any>;
	errorDetails?: Record<string, any>;
	timestamp: Date; // Sẽ là createdAt
}

@Injectable()
export class PaymentLogsService {
	private readonly logger = new Logger(PaymentLogsService.name);
	private paymentLogs: PaymentLog[] = [];

	constructor(
		// @Inject(forwardRef(() => TransactionsService)) // Bỏ comment nếu cần populate transaction
		// private readonly transactionsService: TransactionsService,
	) {
	}

	// Hàm này sẽ được gọi bởi các service khác để ghi log
	async createLog(createDto: CreatePaymentLogDto): Promise<PaymentLogDto> {
		const newLog: PaymentLog = {
			id: uuidv4(),
			transactionId: createDto.transactionId,
			level: createDto.level || LogLevel.INFO,
			message: createDto.message,
			context: createDto.context,
			requestPayload: createDto.requestPayload,
			responsePayload: createDto.responsePayload,
			errorDetails: createDto.errorDetails,
			timestamp: new Date(),
		};
		this.paymentLogs.push(newLog);
		this.logger.log(`Created payment log ID: ${newLog.id} [${newLog.level}] ${newLog.context || ''}: ${newLog.message}`);
		return new PaymentLogDto(newLog); // Trả về DTO, timestamp đã có trong newLog
	}

	async findAll(
		page: number = 1,
		limit: number = 10,
		transactionId?: string,
		level?: LogLevel,
		context?: string,
		dateFrom?: Date,
		dateTo?: Date,
	): Promise<PaginatedPaymentLogResponseDto> {
		const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
		const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit)) || 10));
		let filtered = [...this.paymentLogs];

		if (transactionId) {
			filtered = filtered.filter(log => log.transactionId === transactionId);
		}
		if (level) {
			filtered = filtered.filter(log => log.level === level);
		}
		if (context) {
			const lowerContext = context.toLowerCase();
			filtered = filtered.filter(log => log.context && log.context.toLowerCase().includes(lowerContext));
		}
		if (dateFrom) {
			filtered = filtered.filter(log => new Date(log.timestamp) >= new Date(dateFrom));
		}
		if (dateTo) {
			// Include logs up to the end of the dateTo
			filtered = filtered.filter(log => new Date(log.timestamp) <= new Date(new Date(dateTo).setHours(23, 59, 59, 999)));
		}


		// Sắp xếp theo thời gian mới nhất lên đầu
		filtered.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

		const total = filtered.length;
		const totalPages = Math.ceil(total / sanitizedLimit);
		const skip = (sanitizedPage - 1) * sanitizedLimit;
		const dataInternal = filtered.slice(skip, skip + sanitizedLimit);

		// mapToDto không cần thiết lắm nếu PaymentLogDto constructor xử lý tốt
		// và không cần populate phức tạp từ service khác
		const data = dataInternal.map(log => new PaymentLogDto(log));

		return {
			data,
			meta: { total, page: sanitizedPage, limit: sanitizedLimit, totalPages },
		};
	}

	async findOne(id: string): Promise<PaymentLogDto> {
		const logEntry = this.paymentLogs.find(log => log.id === id);
		if (!logEntry) {
			throw new NotFoundException(`Payment log với ID "${id}" không tìm thấy.`);
		}
		return new PaymentLogDto(logEntry);
	}

	// Logs thường là immutable, nên không có hàm update.
	// Hàm remove có thể cần cho mục đích dọn dẹp hoặc tuân thủ GDPR, nhưng cần cẩn trọng.
	async remove(id: string): Promise<void> {
		const index = this.paymentLogs.findIndex(log => log.id === id);
		if (index === -1) {
			throw new NotFoundException(`Payment log với ID "${id}" không tìm thấy.`);
		}
		this.paymentLogs.splice(index, 1);
		this.logger.log(`Removed payment log ID: ${id}`);
	}

	async clearAll(): Promise<void> {
		this.logger.log('Clearing all payment logs...');
		this.paymentLogs = [];
		this.logger.log('All payment logs cleared.');
	}
}
