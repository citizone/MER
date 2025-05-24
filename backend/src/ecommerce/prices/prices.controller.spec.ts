import { Test, TestingModule } from '@nestjs/testing';
import { PricesController } from './prices.controller';
import { PricesService } from './prices.service';
import { ProductsService } from '@ecommerce-production/production.service'; // Import for mocking
import { CreatePriceDto } from '@ecommerce-prices/dto/create-price.dto'; // Assuming DiscountType is in create-price.dto
import { PriceDto } from './dto/price.dto';

const mockPricesService = {
	create: jest.fn(),
	findAll: jest.fn(),
	findOne: jest.fn(),
	update: jest.fn(),
	remove: jest.fn(),
	getCurrentEffectivePrice: jest.fn(),
};

// Mock ProductsService for the specific endpoint in controller
const mockProductsServiceForController = {
	findOne: jest.fn(),
};


describe('PricesController', () => {
	let controller: PricesController;
	let pricesService: PricesService;

	const mockProductInfo = { id: 'prod-id', name: 'Sample Product', sku: 'SKU123' };
	const dateNow = new Date();
	const mockPriceDtoEntry = (partial: Partial<PriceDto>): PriceDto => {
		return new PriceDto({
			id: 'price-uuid',
			product: mockProductInfo,
			price: 1000,
			currency: 'VND',
			priceListName: 'Base',
			isActive: true,
			createdAt: dateNow,
			updatedAt: dateNow,
			...partial,
		});
	};


	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			controllers: [PricesController],
			providers: [
				{ provide: PricesService, useValue: mockPricesService },
				// Provide mock ProductsService if controller directly uses it (e.g., for getCurrentEffectivePrice mapping)
				{ provide: ProductsService, useValue: mockProductsServiceForController },
			],
		}).compile();

		controller = module.get<PricesController>(PricesController);
		pricesService = module.get<PricesService>(PricesService); // This is the mock
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(controller).toBeDefined();
	});

	describe('create', () => {
		it('should call service.create with dto', async () => {
			const dto: CreatePriceDto = {
				productId: 'prod-id',
				priceListName: 'Sale',
				price: 900,
				startDate: new Date(),
			};
			const expectedResult = mockPriceDtoEntry({ priceListName: 'Sale', price: 900 });
			mockPricesService.create.mockResolvedValue(expectedResult);
			await controller.create(dto);
			expect(mockPricesService.create).toHaveBeenCalledWith(dto);
		});
	});

	describe('getCurrentEffectivePriceForProduct', () => {
		const productId = 'prod-uuid-1';
		const mockPriceEntry = { // This is the internal PriceEntry structure
			id: 'effective-price-id',
			productId,
			price: 80,
			currency: 'VND',
			priceListName: 'Summer Sale',
			priority: 1,
			isActive: true,
			createdAt: new Date(),
			updatedAt: new Date(),
		};

		it('should return effective price DTO if found', async () => {
			mockPricesService.getCurrentEffectivePrice.mockResolvedValue(mockPriceEntry);
			// Mock ProductsService.findOne because the controller's mapping logic might call it
			mockProductsServiceForController.findOne.mockResolvedValue({
				id: productId,
				name: 'Effective Product',
				sku: 'EFFSKU',
			});

			const result = await controller.getCurrentEffectivePriceForProduct(productId);
			expect(mockPricesService.getCurrentEffectivePrice).toHaveBeenCalledWith(productId);
			expect(result).not.toBeNull();
			expect(result?.price).toEqual(mockPriceEntry.price);
			expect(result?.product.id).toEqual(productId);
		});

		it('should return null if no effective price is found by service', async () => {
			mockPricesService.getCurrentEffectivePrice.mockResolvedValue(null);
			const result = await controller.getCurrentEffectivePriceForProduct(productId);
			expect(result).toBeNull();
		});
	});

	// Thêm tests cho findAll, findOne, update, remove...
});
