import { Test, TestingModule } from '@nestjs/testing';
import { PricesService } from '@ecommerce-prices/prices.service';
import { ProductsService } from '@ecommerce-production/production.service';
import { CreatePriceDto } from './dto/create-price.dto'; // Giả sử DiscountType ở đây, hoặc PriceType
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';

jest.mock('uuid', () => ({ v4: jest.fn() }));

const mockProductsService = {
	findOne: jest.fn(),
	// findOneBySku: jest.fn(), // Nếu seeder dùng SKU
};
// const mockCategoriesService = { findOne: jest.fn() }; // Nếu có logic liên quan

describe('PricesService', () => {
	let service: PricesService;
	let productsService: ProductsService;
	let mockUuid: string;

	beforeEach(async () => {
		mockUuid = 'mock-price-uuid';
		(uuidv4 as jest.Mock).mockReturnValue(mockUuid);

		const module: TestingModule = await Test.createTestingModule({
			providers: [
				PricesService,
				{ provide: ProductsService, useValue: mockProductsService },
				// { provide: CategoriesService, useValue: mockCategoriesService },
			],
		}).compile();

		service = module.get<PricesService>(PricesService);
		productsService = module.get<ProductsService>(ProductsService);
		(service as any).prices = []; // Reset store
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(service).toBeDefined();
	});

	describe('create', () => {
		const productId = 'product-uuid-1';
		const mockProduct = { id: productId, name: 'Test Product', sku: 'SKU123' }; // ProductDto fields
		const createDtoBase: CreatePriceDto = {
			productId,
			priceListName: 'Base Price',
			price: 1000,
			startDate: new Date(),
		};

		it('should create a price entry successfully', async () => {
			mockProductsService.findOne.mockResolvedValue(mockProduct);
			const result = await service.create(createDtoBase);
			expect(result.productId).toEqual(productId); // mapPriceToDto sẽ trả về product object
			expect(result.price).toEqual(createDtoBase.price);
			expect(result.id).toEqual(mockUuid);
			expect((service as any).prices).toHaveLength(1);
		});

		it('should throw BadRequestException if product does not exist', async () => {
			mockProductsService.findOne.mockRejectedValue(new NotFoundException());
			await expect(service.create(createDtoBase)).rejects.toThrow(BadRequestException);
		});

		it('should throw BadRequestException if endDate is before startDate', async () => {
			mockProductsService.findOne.mockResolvedValue(mockProduct);
			const startDate = new Date('2025-06-01');
			const endDate = new Date('2025-05-01');
			await expect(service.create({ ...createDtoBase, startDate, endDate })).rejects.toThrow(BadRequestException);
		});
	});

	describe('getCurrentEffectivePrice', () => {
		const productId = 'product-uuid-active';
		const basePrice = 100;
		const salePrice = 80;
		const futureSalePrice = 70;
		const now = new Date();
		const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
		const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
		const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

		beforeEach(async () => {
			mockProductsService.findOne.mockResolvedValue({ id: productId, name: 'Active Product', sku: 'ACTIVEPROD' });
			(service as any).prices = [
				// Base price (no dates, low priority)
				// { id: 'uuid-base', productId, price: basePrice, currency: 'VND', priceListName: 'Base', priority: 10, isActive: true, createdAt: yesterday, updatedAt: yesterday },
				// Active Sale (higher priority)
				{
					id: 'uuid-sale-active',
					productId,
					price: salePrice,
					currency: 'VND',
					priceListName: 'Summer Sale',
					startDate: yesterday,
					endDate: tomorrow,
					priority: 1,
					isActive: true,
					createdAt: yesterday,
					updatedAt: yesterday,
				},
				// Future Sale (not yet active)
				{
					id: 'uuid-sale-future',
					productId,
					price: futureSalePrice,
					currency: 'VND',
					priceListName: 'Autumn Sale',
					startDate: tomorrow,
					endDate: nextWeek,
					priority: 0,
					isActive: true,
					createdAt: yesterday,
					updatedAt: yesterday,
				},
				// Expired Sale
				{
					id: 'uuid-sale-expired',
					productId,
					price: 90,
					currency: 'VND',
					priceListName: 'Spring Sale',
					startDate: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000),
					endDate: yesterday,
					priority: 1,
					isActive: true,
					createdAt: yesterday,
					updatedAt: yesterday,
				},
				// Inactive Sale
				{
					id: 'uuid-sale-inactive',
					productId,
					price: 75,
					currency: 'VND',
					priceListName: 'Clearance',
					startDate: yesterday,
					endDate: tomorrow,
					priority: 0,
					isActive: false,
					createdAt: yesterday,
					updatedAt: yesterday,
				},
			];
		});

		it('should return the active sale price with highest priority', async () => {
			const effectivePrice = await service.getCurrentEffectivePrice(productId);
			expect(effectivePrice).not.toBeNull();
			expect(effectivePrice?.price).toEqual(salePrice);
			expect(effectivePrice?.priceListName).toEqual('Summer Sale');
		});

		it('should return null if no active price found for the current date', async () => {
			const farFutureDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
			const effectivePrice = await service.getCurrentEffectivePrice(productId, farFutureDate);
			expect(effectivePrice).toBeNull(); // Assuming base price is not handled by this method
		});

		it('should return null if product does not exist', async () => {
			mockProductsService.findOne.mockResolvedValue(null); // Simulate product not found
			const effectivePrice = await service.getCurrentEffectivePrice('non-existent-product-id');
			expect(effectivePrice).toBeNull();
		});
	});

	// Thêm tests cho findAll, findOne, update, remove...
});
