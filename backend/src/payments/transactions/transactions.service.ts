import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
	CreateTransactionDto,
	TransactionStatus,
	TransactionType,
} from '@payments-transaction/dto/create-transaction.dto';
import { UpdateTransactionDto } from '@payments-transaction/dto/update-transaction.dto';
import {
	TransactionDto,
	TransactionOrderInfoDto,
	TransactionUserInfo,
} from '@payments-transaction/dto/transaction.dto';
import { PaginatedTransactionResponseDto } from '@payments-transaction/dto/paginated-transaction-response.dto';
// Giả sử bạn sẽ có các service này để validate và lấy thông tin
// import { OrdersService } from '../../ecommerce/orders/orders.service'; // Ví dụ
// import { InvoicesService } from '../../ecommerce/invoices/invoices.service'; // Ví dụ
// import { UsersService } from '../../users/users.service'; // Hoặc CustomersService
import { v4 as uuidv4 } from 'uuid';

interface Transaction {
	id: string;
	orderId?: string;
	invoiceId?: string;
	userId?: string;
	amount: number;
	currency: string;
	paymentMethod: string;
	gatewayTransactionId?: string;
	status: TransactionStatus;
	type: TransactionType;
	description?: string;
	metadata?: Record<string, any>;
	createdAt: Date;
	updatedAt: Date;
}

@Injectable()
export class TransactionsService {
	private readonly logger = new Logger(TransactionsService.name);
	private transactions: Transaction[] = [];

	constructor(
		// @Inject(forwardRef(() => OrdersService))
		// private readonly ordersService: OrdersService,
		// @Inject(forwardRef(() => UsersService))
		// private readonly usersService: UsersService,
	) {
	}

	// Hàm helper để map Transaction (dữ liệu nội bộ) sang TransactionDto
	private async mapTransactionToDto(transaction: Transaction): Promise<TransactionDto> {
		let orderInfo: TransactionOrderInfoDto | undefined = undefined;
		if (transaction.orderId) {
			// Logic lấy thông tin đơn hàng từ OrdersService
			// try {
			//     const order = await this.ordersService.findOne(transaction.orderId);
			//     if (order) orderInfo = { id: order.id, orderCode: order.code /* ví dụ */ };
			// } catch (e) { this.logger.warn(`Order ID "${transaction.orderId}" not found for transaction "${transaction.id}"`); }
			orderInfo = { id: transaction.orderId, orderCode: `ORDER-${transaction.orderId.slice(0, 8)}` }; // Placeholder
		}

		let userInfo: TransactionUserInfo | undefined = undefined;
		if (transaction.userId) {
			// Logic lấy thông tin người dùng từ UsersService/CustomersService
			// try {
			//     const user = await this.usersService.findOne(transaction.userId);
			//     if (user) userInfo = { id: user.id, name: user.name, email: user.email };
			// } catch (e) { this.logger.warn(`User ID "${transaction.userId}" not found for transaction "${transaction.id}"`); }
			userInfo = {
				id: transaction.userId,
				name: `User ${transaction.userId.slice(0, 8)}`,
				email: `user_${transaction.userId.slice(0, 4)}@example.com`,
			}; // Placeholder
		}

		return new TransactionDto({
			...transaction,
			order: orderInfo,
			user: userInfo,
		});
	}

	async create(createDto: CreateTransactionDto): Promise<TransactionDto> {
		const { orderId, userId, gatewayTransactionId, amount, currency, paymentMethod, type } = createDto;

		// (Nâng cao) Kiểm tra orderId, userId có tồn tại không nếu cần
		if (orderId) {
			// const orderExists = await this.ordersService.findOne(orderId).catch(() => null);
			// if (!orderExists) throw new BadRequestException(`Đơn hàng với ID "${orderId}" không tồn tại.`);
			this.logger.log(`Transaction linked to orderId: ${orderId}`);
		}
		if (userId) {
			// const userExists = await this.usersService.findOne(userId).catch(() => null);
			// if (!userExists) throw new BadRequestException(`Người dùng với ID "${userId}" không tồn tại.`);
			this.logger.log(`Transaction linked to userId: ${userId}`);
		}

		// (Tùy chọn) Kiểm tra trùng lặp gatewayTransactionId nếu nó là duy nhất
		if (gatewayTransactionId) {
			const existingByGatewayId = this.transactions.find(t => t.gatewayTransactionId === gatewayTransactionId);
			if (existingByGatewayId) {
				throw new ConflictException(`Giao dịch với gatewayTransactionId "${gatewayTransactionId}" đã tồn tại.`);
			}
		}

		const newTransaction: Transaction = {
			id: uuidv4(),
			orderId,
			invoiceId: createDto.invoiceId,
			userId,
			amount,
			currency: currency || 'VND',
			paymentMethod,
			gatewayTransactionId,
			status: createDto.status || TransactionStatus.PENDING,
			type: type || TransactionType.PAYMENT,
			description: createDto.description,
			metadata: createDto.metadata,
			createdAt: new Date(),
			updatedAt: new Date(),
		};
		this.transactions.push(newTransaction);
		this.logger.log(`Created transaction ID: ${newTransaction.id} for order: ${orderId || 'N/A'}, amount: ${amount} ${newTransaction.currency}`);
		return this.mapTransactionToDto(newTransaction);
	}

	async findAll(
		page: number = 1,
		limit: number = 10,
		orderId?: string,
		userId?: string,
		status?: TransactionStatus,
		type?: TransactionType,
		paymentMethod?: string,
		dateFrom?: Date,
		dateTo?: Date,
	): Promise<PaginatedTransactionResponseDto> {
		const sanitizedPage = Math.max(1, Math.floor(Number(page)) || 1);
		const sanitizedLimit = Math.max(1, Math.min(100, Math.floor(Number(limit)) || 10));
		let filtered = [...this.transactions];

		if (orderId) filtered = filtered.filter(t => t.orderId === orderId);
		if (userId) filtered = filtered.filter(t => t.userId === userId);
		if (status) filtered = filtered.filter(t => t.status === status);
		if (type) filtered = filtered.filter(t => t.type === type);
		if (paymentMethod) filtered = filtered.filter(t => t.paymentMethod.toLowerCase().includes(paymentMethod.toLowerCase()));
		if (dateFrom) filtered = filtered.filter(t => new Date(t.createdAt) >= new Date(dateFrom));
		if (dateTo) filtered = filtered.filter(t => new Date(t.createdAt) <= new Date(new Date(dateTo).setHours(23, 59, 59, 999)));


		filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

		const total = filtered.length;
		const totalPages = Math.ceil(total / sanitizedLimit);
		const skip = (sanitizedPage - 1) * sanitizedLimit;
		const dataInternal = filtered.slice(skip, skip + sanitizedLimit);
		const data = await Promise.all(dataInternal.map(t => this.mapTransactionToDto(t)));

		return {
			data,
			meta: { total, page: sanitizedPage, limit: sanitizedLimit, totalPages },
		};
	}

	async findOne(id: string): Promise<TransactionDto> {
		const transactionInternal = this.transactions.find(t => t.id === id);
		if (!transactionInternal) {
			throw new NotFoundException(`Giao dịch với ID "${id}" không tìm thấy.`);
		}
		return this.mapTransactionToDto(transactionInternal);
	}

	async updateStatus(id: string, status: TransactionStatus, gatewayTransactionId?: string, metadata?: Record<string, any>): Promise<TransactionDto> {
		const index = this.transactions.findIndex(t => t.id === id);
		if (index === -1) {
			throw new NotFoundException(`Giao dịch với ID "${id}" không tìm thấy.`);
		}
		const transactionToUpdate = { ...this.transactions[index] };
		transactionToUpdate.status = status;
		if (gatewayTransactionId) transactionToUpdate.gatewayTransactionId = gatewayTransactionId;
		if (metadata) transactionToUpdate.metadata = { ...transactionToUpdate.metadata, ...metadata };
		transactionToUpdate.updatedAt = new Date();

		this.transactions[index] = transactionToUpdate;
		this.logger.log(`Updated status for transaction ID: ${id} to ${status}`);
		return this.mapTransactionToDto(transactionToUpdate);
	}

	// Update dùng DTO chung chung hơn, ít dùng trực tiếp để thay đổi các thông tin nhạy cảm
	async update(id: string, updateDto: UpdateTransactionDto): Promise<TransactionDto> {
		const index = this.transactions.findIndex(t => t.id === id);
		if (index === -1) {
			throw new NotFoundException(`Giao dịch với ID "${id}" không tìm thấy.`);
		}
		const transactionToUpdate = { ...this.transactions[index] };

		if (updateDto.status !== undefined) transactionToUpdate.status = updateDto.status;
		if (updateDto.gatewayTransactionId !== undefined) transactionToUpdate.gatewayTransactionId = updateDto.gatewayTransactionId;
		if (updateDto.description !== undefined) transactionToUpdate.description = updateDto.description;
		if (updateDto.metadata !== undefined) transactionToUpdate.metadata = updateDto.metadata;

		transactionToUpdate.updatedAt = new Date();
		this.transactions[index] = transactionToUpdate;
		return this.mapTransactionToDto(transactionToUpdate);
	}


	async remove(id: string): Promise<void> {
		const index = this.transactions.findIndex(t => t.id === id);
		if (index === -1) {
			throw new NotFoundException(`Giao dịch với ID "${id}" không tìm thấy.`);
		}
		// (Nâng cao) Cân nhắc không cho xóa giao dịch đã hoàn thành
		this.transactions.splice(index, 1);
		this.logger.log(`Removed transaction ID: ${id}`);
	}
}
