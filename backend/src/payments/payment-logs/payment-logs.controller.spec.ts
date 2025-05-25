import { Test, TestingModule } from '@nestjs/testing';
import { PaymentLogsController } from '@payments-logs/payment-logs.controller';
import { PaymentLogsService } from '@payments-logs/payment-logs.service';
import { PaginatedPaymentLogResponseDto } from '@payments-logs/dto/paginated-payment-log-response.dto';

const mockPaymentLogsService = {
	findAll: jest.fn(),
	findOne: jest.fn(),
	remove: jest.fn(),
};

describe('PaymentLogsController', () => {
	let controller: PaymentLogsController;

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			controllers: [PaymentLogsController],
			providers: [{ provide: PaymentLogsService, useValue: mockPaymentLogsService }],
		}).compile();

		controller = module.get<PaymentLogsController>(PaymentLogsController);
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(controller).toBeDefined();
	});

	describe('findAll', () => {
		it('should call service.findAll with query params', async () => {
			const mockResponse: PaginatedPaymentLogResponseDto = {
				data: [],
				meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
			};
			mockPaymentLogsService.findAll.mockResolvedValue(mockResponse);
			await controller.findAll(1, 10, 'txid', undefined, 'context', undefined, undefined);
			expect(mockPaymentLogsService.findAll).toHaveBeenCalledWith(1, 10, 'txid', undefined, 'context', undefined, undefined);
		});
	});
	// Thêm tests cho findOne, remove
});
