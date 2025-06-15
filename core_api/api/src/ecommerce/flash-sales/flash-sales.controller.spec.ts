import { Test, TestingModule } from '@nestjs/testing';
import { FlashSalesController } from '@ecommerce-flash-sales/flash-sales.controller';
import { FlashSalesService } from '@ecommerce-flash-sales/flash-sales.service';
import { DiscountType } from '@ecommerce-discounts/dto/create-discount.dto';
import { CreateFlashSaleDto } from '@ecommerce-flash-sales/dto/create-flash-sale.dto';
import { FlashSaleProductInputDto } from '@ecommerce-flash-sales/dto/flash-sale-product.dto';

const mockFlashSalesService = {
	create: jest.fn(),
	findAll: jest.fn(),
	findOne: jest.fn(),
	update: jest.fn(),
	remove: jest.fn(),
};

describe('FlashSalesController', () => {
	let controller: FlashSalesController;

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			controllers: [FlashSalesController],
			providers: [{ provide: FlashSalesService, useValue: mockFlashSalesService }],
		}).compile();

		controller = module.get<FlashSalesController>(FlashSalesController);
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(controller).toBeDefined();
	});

	describe('create', () => {
		it('should call service.create with dto', async () => {
			const productInput: FlashSaleProductInputDto = {
				productId: 'prod-id',
				discountType: DiscountType.PERCENTAGE,
				discountValue: 10,
				flashSaleStock: 5,
				maxQuantityPerUser: 0,
			};
			const dto: CreateFlashSaleDto = {
				name: 'New Flash Sale',
				startDate: new Date(),
				endDate: new Date(Date.now() + 3600000),
				products: [productInput],
			};
			const mockResult = {
				id: '1', ...dto,
				products: [],
				isActive: true,
				createdAt: new Date(),
				updatedAt: new Date(),
			}; // Simplified mock
			mockFlashSalesService.create.mockResolvedValue(mockResult);
			await controller.create(dto);
			expect(mockFlashSalesService.create).toHaveBeenCalledWith(dto);
		});
	});
	// Thêm tests khác
});
