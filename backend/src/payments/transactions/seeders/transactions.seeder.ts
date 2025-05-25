import { Injectable, Logger } from '@nestjs/common';
import { TransactionsService } from '@payments-transaction/transactions.service';
import { defaultTransactionsData } from '@payments-transaction/data/default-transactions.data';
import { CreateTransactionDto } from '@payments-transaction/dto/create-transaction.dto';
// import { OrdersService } from '../../../ecommerce/orders/orders.service'; // Nếu cần tìm orderId
// import { UsersService } from '../../../users/users.service'; // Nếu cần tìm userId

@Injectable()
export class TransactionsSeederService {
	private readonly logger = new Logger(TransactionsSeederService.name);

	constructor(
		private readonly transactionsService: TransactionsService,
		// @Inject(forwardRef(() => OrdersService))
		// private readonly ordersService: OrdersService,
		// @Inject(forwardRef(() => UsersService))
		// private readonly usersService: UsersService,
	) {
	}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding giao dịch...');

		for (const transData of defaultTransactionsData) {
			try {
				// (Nâng cao) Kiểm tra xem giao dịch tương tự (ví dụ theo gatewayTransactionId) đã tồn tại chưa
				// const existingTransaction = await this.transactionsService.findByGatewayId(transData.gatewayTransactionId);
				// if (existingTransaction) {
				//    this.logger.log(`Giao dịch với gateway ID "${transData.gatewayTransactionId}" đã tồn tại. Bỏ qua.`);
				//    continue;
				// }

				// Logic để lấy orderId và userId thực tế từ các service khác
				// Ví dụ:
				let actualOrderId = transData.orderId; // Giữ nguyên nếu nó đã là UUID hoặc là placeholder sẽ được xử lý ở service
				let actualUserId = transData.userId;   // Tương tự

				// if (transData.orderSkuOrCode && this.ordersService) {
				//     const order = await this.ordersService.findByCode(transData.orderSkuOrCode);
				//     if (order) actualOrderId = order.id;
				//     else this.logger.warn(`Không tìm thấy order cho placeholder: ${transData.orderSkuOrCode}`);
				// }
				// if (transData.userEmail && this.usersService) {
				//     const user = await this.usersService.findByEmail(transData.userEmail);
				//     if (user) actualUserId = user.id;
				//     else this.logger.warn(`Không tìm thấy user cho email: ${transData.userEmail}`);
				// }


				const transactionToCreate: CreateTransactionDto = {
					...transData,
					orderId: actualOrderId, // Sử dụng ID đã được resolve (nếu có)
					userId: actualUserId,   // Sử dụng ID đã được resolve (nếu có)
				};

				await this.transactionsService.create(transactionToCreate);
				this.logger.log(`Đã seed thành công giao dịch cho order "${transData.orderId || 'N/A'}", user "${transData.userId || 'N/A'}".`);

			} catch (error) {
				this.logger.error(`Lỗi khi seeding giao dịch cho order "${transData.orderId || 'N/A'}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Quá trình seeding giao dịch đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả giao dịch...');
		const result = await this.transactionsService.findAll(1, 10000);
		for (const transaction of result.data) {
			try {
				await this.transactionsService.remove(transaction.id);
				this.logger.log(`Đã xóa giao dịch ID "${transaction.id}".`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa giao dịch ID "${transaction.id}": ${error.message}`);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả giao dịch.');
	}
}
