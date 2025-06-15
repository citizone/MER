import { Injectable, Logger } from '@nestjs/common';
import { PaymentLogsService } from '@payments-logs/payment-logs.service';
import { defaultPaymentLogsData } from '@payments-logs/data/default-payment-logs.data';

@Injectable()
export class PaymentLogsSeederService {
	private readonly logger = new Logger(PaymentLogsSeederService.name);

	constructor(
		private readonly paymentLogsService: PaymentLogsService,
		// @Inject(forwardRef(() => TransactionsService)) // Bỏ comment nếu cần lấy Transaction ID thực tế
		// private readonly transactionsService: TransactionsService,
	) {
	}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding payment logs...');

		// Lấy một vài transactionId thực tế nếu có để log được liên kết
		// let sampleTransactionIds: string[] = [];
		// if (this.transactionsService) {
		//     const transactions = await this.transactionsService.findAll(1, 5); // Lấy 5 giao dịch đầu
		//     sampleTransactionIds = transactions.data.map(t => t.id);
		// }

		for (const logData of defaultPaymentLogsData) {
			try {
				// const logToCreate = { ...logData };
				// if (sampleTransactionIds.length > 0 && !logData.transactionId) {
				//     // Gán ngẫu nhiên một transactionId nếu logData chưa có
				//     logToCreate.transactionId = sampleTransactionIds[Math.floor(Math.random() * sampleTransactionIds.length)];
				// }

				// Hiện tại, defaultPaymentLogsData đã có transactionId placeholder
				await this.paymentLogsService.createLog(logData);
				// Không có log cụ thể ở đây vì createLog đã log rồi
			} catch (error) {
				this.logger.error(`Lỗi khi seeding payment log: ${error.message}`, error.stack);
			}
		}
		this.logger.log('Quá trình seeding payment logs đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả payment logs...');
		await this.paymentLogsService.clearAll(); // Giả sử có hàm clearAll
		this.logger.log('Hoàn tất xóa tất cả payment logs.');
	}
}
