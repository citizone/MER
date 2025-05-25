import { Test, TestingModule } from '@nestjs/testing';
import { PaymentMethodsService } from '@payments-method/payment-methods.service';
import { CreatePaymentMethodDto } from '@payments-method/dto/create-payment-method.dto';
import { ConflictException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';

jest.mock('uuid', () => ({ v4: jest.fn() }));

describe('PaymentMethodsService', () => {
	let service: PaymentMethodsService;
	let mockUuid: string;

	beforeEach(async () => {
		mockUuid = 'mock-pm-uuid';
		(uuidv4 as jest.Mock).mockReturnValue(mockUuid);

		const module: TestingModule = await Test.createTestingModule({
			providers: [PaymentMethodsService],
		}).compile();

		service = module.get<PaymentMethodsService>(PaymentMethodsService);
		(service as any).paymentMethods = []; // Reset store
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(service).toBeDefined();
	});

	describe('create', () => {
		const createDto: CreatePaymentMethodDto = { name: 'Ví Momo', code: 'MOMO_WALLET' };

		it('should create a payment method successfully', async () => {
			const result = await service.create(createDto);
			expect(result.name).toEqual(createDto.name);
			expect(result.code).toEqual(createDto.code.toUpperCase());
			expect(result.id).toEqual(mockUuid);
			expect((service as any).paymentMethods).toHaveLength(1);
		});

		it('should throw ConflictException if code exists', async () => {
			await service.create(createDto);
			await expect(service.create({ ...createDto, name: 'Momo Khác' })).rejects.toThrow(ConflictException);
		});

		it('should throw ConflictException if name exists', async () => {
			await service.create(createDto);
			await expect(service.create({ name: 'Ví Momo', code: 'MOMO_NEW' })).rejects.toThrow(ConflictException);
		});
	});
	// Thêm tests cho findAll, findOne, findOneByCode, update, remove...
});
