import { Test, TestingModule } from '@nestjs/testing';
import { PaymentMethodsController } from '@payments-method/payment-methods.controller';
import { PaymentMethodsService } from '@payments-method/payment-methods.service';
import { CreatePaymentMethodDto } from '@payments-method/dto/create-payment-method.dto';

const mockPaymentMethodsService = {
	create: jest.fn(),
	findAll: jest.fn(),
	findOne: jest.fn(),
	update: jest.fn(),
	remove: jest.fn(),
};

describe('PaymentMethodsController', () => {
	let controller: PaymentMethodsController;

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			controllers: [PaymentMethodsController],
			providers: [{ provide: PaymentMethodsService, useValue: mockPaymentMethodsService }],
		}).compile();

		controller = module.get<PaymentMethodsController>(PaymentMethodsController);
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(controller).toBeDefined();
	});

	describe('create', () => {
		it('should call service.create with dto', async () => {
			const dto: CreatePaymentMethodDto = { name: 'ZaloPay', code: 'ZALOPAY' };
			const mockResult = { id: '1', ...dto, isEnabled: true, createdAt: new Date(), updatedAt: new Date() };
			mockPaymentMethodsService.create.mockResolvedValue(mockResult);
			await controller.create(dto);
			expect(mockPaymentMethodsService.create).toHaveBeenCalledWith(dto);
		});
	});
	// Thêm tests khác
});
