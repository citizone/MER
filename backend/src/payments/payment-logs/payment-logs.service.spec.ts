import { Test, TestingModule } from '@nestjs/testing';
import { PaymentLogsService } from '@payments-logs/payment-logs.service';
import { CreatePaymentLogDto, LogLevel } from '@payments-logs/dto/create-payment-log.dto';
import { v4 as uuidv4 } from 'uuid';

jest.mock('uuid', () => ({ v4: jest.fn() }));

describe('PaymentLogsService', () => {
	let service: PaymentLogsService;
	let mockUuid: string;

	beforeEach(async () => {
		mockUuid = 'mock-log-uuid';
		(uuidv4 as jest.Mock).mockReturnValue(mockUuid);

		const module: TestingModule = await Test.createTestingModule({
			providers: [PaymentLogsService],
		}).compile();

		service = module.get<PaymentLogsService>(PaymentLogsService);
		(service as any).paymentLogs = []; // Reset store
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(service).toBeDefined();
	});

	describe('createLog', () => {
		it('should create and return a payment log DTO', async () => {
			const dto: CreatePaymentLogDto = {
				level: LogLevel.INFO,
				message: 'Test log message',
				context: 'TestContext',
			};
			const result = await service.createLog(dto);
			expect(result.id).toEqual(mockUuid);
			expect(result.message).toEqual(dto.message);
			expect(result.level).toEqual(LogLevel.INFO);
			expect((service as any).paymentLogs).toHaveLength(1);
		});
	});

	describe('findAll', () => {
		it('should return paginated logs', async () => {
			await service.createLog({ level: LogLevel.INFO, message: 'Log 1' });
			await service.createLog({ level: LogLevel.ERROR, message: 'Log 2', transactionId: 'tx1' });

			const result = await service.findAll(1, 1, 'tx1', LogLevel.ERROR);
			expect(result.data).toHaveLength(1);
			expect(result.data[0].message).toEqual('Log 2');
			expect(result.meta.total).toEqual(1); // Vì đã lọc
		});
	});
	// Thêm tests cho findOne, remove, clearAll
});
