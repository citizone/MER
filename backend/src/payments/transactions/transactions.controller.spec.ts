import { Test, TestingModule } from '@nestjs/testing';
import { TransactionsController } from '@payments-transaction/transactions.controller';
import { TransactionsService } from '@payments-transaction/transactions.service';
import {
	CreateTransactionDto,
	TransactionStatus,
	TransactionType,
} from '@payments-transaction/dto/create-transaction.dto';

const mockTransactionsService = {
	create: jest.fn(),
	findAll: jest.fn(),
	findOne: jest.fn(),
	update: jest.fn(),
	remove: jest.fn(),
};

describe('TransactionsController', () => {
	let controller: TransactionsController;

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			controllers: [TransactionsController],
			providers: [{ provide: TransactionsService, useValue: mockTransactionsService }],
		}).compile();

		controller = module.get<TransactionsController>(TransactionsController);
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(controller).toBeDefined();
	});

	describe('create', () => {
		it('should call service.create with dto', async () => {
			const dto: CreateTransactionDto = {
				amount: 500,
				currency: 'USD',
				paymentMethod: 'PayPal',
				status: TransactionStatus.SUCCESSFUL,
				type: TransactionType.PAYMENT,
				orderId: 'o1',
			};
			const mockResult = { id: '1', ...dto, createdAt: new Date(), updatedAt: new Date() };
			mockTransactionsService.create.mockResolvedValue(mockResult);
			await controller.create(dto);
			expect(mockTransactionsService.create).toHaveBeenCalledWith(dto);
		});
	});
	// Thêm tests khác
});
