import { Test, TestingModule } from '@nestjs/testing';
import { TransactionsService } from '@payments-transaction/transactions.service';
import {
	CreateTransactionDto,
	TransactionStatus,
	TransactionType,
} from '@payments-transaction/dto/create-transaction.dto';
// import { OrdersService } from '../../ecommerce/orders/orders.service';
// import { UsersService } from '../../users/users.service';
import { ConflictException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';

jest.mock('uuid', () => ({ v4: jest.fn() }));

// const mockOrdersService = { findOne: jest.fn() };
// const mockUsersService = { findOne: jest.fn() };

describe('TransactionsService', () => {
	let service: TransactionsService;
	let mockUuid: string;

	beforeEach(async () => {
		mockUuid = 'mock-trans-uuid';
		(uuidv4 as jest.Mock).mockReturnValue(mockUuid);

		const module: TestingModule = await Test.createTestingModule({
			providers: [
				TransactionsService,
				// { provide: OrdersService, useValue: mockOrdersService },
				// { provide: UsersService, useValue: mockUsersService },
			],
		}).compile();

		service = module.get<TransactionsService>(TransactionsService);
		(service as any).transactions = []; // Reset store
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(service).toBeDefined();
	});

	describe('create', () => {
		const createDto: CreateTransactionDto = {
			orderId: 'order-123',
			userId: 'user-456',
			amount: 100000,
			currency: 'VND',
			paymentMethod: 'Momo',
			status: TransactionStatus.PENDING,
			type: TransactionType.PAYMENT,
		};

		it('should create a transaction successfully', async () => {
			// mockOrdersService.findOne.mockResolvedValue({ id: 'order-123' }); // Giả lập order tồn tại
			// mockUsersService.findOne.mockResolvedValue({ id: 'user-456' });   // Giả lập user tồn tại

			const result = await service.create(createDto);
			expect(result.id).toEqual(mockUuid);
			expect(result.amount).toEqual(createDto.amount);
			expect(result.status).toEqual(TransactionStatus.PENDING);
			expect((service as any).transactions).toHaveLength(1);
		});

		it('should throw ConflictException if gatewayTransactionId already exists', async () => {
			const dtoWithGatewayId = { ...createDto, gatewayTransactionId: 'gw_123' };
			await service.create(dtoWithGatewayId);
			await expect(service.create(dtoWithGatewayId)).rejects.toThrow(ConflictException);
		});

		// Thêm test cho trường hợp orderId hoặc userId không tồn tại nếu bạn implement validation đó
	});

	// Thêm tests cho findAll, findOne, updateStatus, update, remove...
});
