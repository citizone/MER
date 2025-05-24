import { Test, TestingModule } from '@nestjs/testing';
import { FlashSalesService } from '@ecommerce-flash-sales/flash-sales.service';
import { ProductsService } from '@ecommerce-production/production.service';
import { DiscountType } from '@ecommerce-discounts/dto/create-discount.dto';
import { CreateFlashSaleDto } from '@ecommerce-flash-sales/dto/create-flash-sale.dto';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { FlashSaleProductInputDto } from '@ecommerce-flash-sales/dto/flash-sale-product.dto';

jest.mock('uuid', () => ({ v4: jest.fn() }));

const mockProductsService = {
	findOne: jest.fn(),
};

describe('FlashSalesService', () => {
	let service: FlashSalesService;
	let productsService: ProductsService;
	let mockUuid: string;

	beforeEach(async () => {
		mockUuid = 'mock-fs-uuid';
		(uuidv4 as jest.Mock).mockReturnValue(mockUuid);

		const module: TestingModule = await Test.createTestingModule({
			providers: [
				FlashSalesService,
				{ provide: ProductsService, useValue: mockProductsService },
			],
		}).compile();

		service = module.get<FlashSalesService>(FlashSalesService);
		productsService = module.get<ProductsService>(ProductsService);
		(service as any).flashSales = []; // Reset store
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(service).toBeDefined();
	});

	describe('create', () => {
		const productInput: FlashSaleProductInputDto = {
			productId: 'prod-uuid-1',
			discountType: DiscountType.PERCENTAGE,
			discountValue: 10,
			flashSaleStock: 100,
			maxQuantityPerUser: 0,
		};
		const mockProduct = { id: 'prod-uuid-1', name: 'Test Product', price: 100000, sku: 'SKU123' };
		const createDtoBase: CreateFlashSaleDto = {
			name: 'Test Flash Sale',
			startDate: new Date(Date.now() + 100000), // future
			endDate: new Date(Date.now() + 200000),   // after start
			products: [productInput],
		};

		it('should create a flash sale successfully', async () => {
			mockProductsService.findOne.mockResolvedValue(mockProduct);
			const result = await service.create(createDtoBase);
			expect(result.name).toEqual(createDtoBase.name);
			expect(result.id).toEqual(mockUuid);
			expect(result.products).toHaveLength(1);
			expect(result.products[0].productId).toEqual(productInput.productId);
			expect((service as any).flashSales).toHaveLength(1);
		});

		it('should throw BadRequestException if endDate is before startDate', async () => {
			const invalidDto = { ...createDtoBase, endDate: new Date(Date.now() - 100000) };
			await expect(service.create(invalidDto)).rejects.toThrow(BadRequestException);
		});

		it('should throw BadRequestException if product in list does not exist', async () => {
			mockProductsService.findOne.mockRejectedValue(new NotFoundException());
			await expect(service.create(createDtoBase)).rejects.toThrow(BadRequestException);
		});

		it('should throw BadRequestException if percentage discountValue is invalid', async () => {
			mockProductsService.findOne.mockResolvedValue(mockProduct);
			const invalidProductInput = { ...productInput, discountValue: 110 }; // > 100%
			const dto = { ...createDtoBase, products: [invalidProductInput] };
			await expect(service.create(dto)).rejects.toThrow(BadRequestException);
		});
	});

	describe('findAll (status filtering)', () => {
		const now = new Date();
		const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
		const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
		const dayAfterTomorrow = new Date(now.getTime() + 48 * 60 * 60 * 1000);

		beforeEach(async () => {
			mockProductsService.findOne.mockResolvedValue({ id: 'any-prod-id', name: 'Any Prod', sku: 'ANY' });
			(service as any).flashSales = []; // Clear before populating
			// Ongoing
			await service.create({
				name: 'FS Ongoing',
				startDate: yesterday,
				endDate: tomorrow,
				products: [{
					productId: 'p1',
					discountType: DiscountType.FIXED_AMOUNT,
					discountValue: 10,
					flashSaleStock: 10,
					maxQuantityPerUser: 0,
				}],
				isActive: true,
			});
			// Upcoming
			await service.create({
				name: 'FS Upcoming',
				startDate: tomorrow,
				endDate: dayAfterTomorrow,
				products: [{
					productId: 'p2',
					discountType: DiscountType.FIXED_AMOUNT,
					discountValue: 10,
					flashSaleStock: 10,
					maxQuantityPerUser: 0,
				}],
				isActive: true,
			});
			// Expired
			await service.create({
				name: 'FS Expired',
				startDate: new Date(now.getTime() - 48 * 60 * 60 * 1000),
				endDate: yesterday,
				products: [{
					productId: 'p3',
					discountType: DiscountType.FIXED_AMOUNT,
					discountValue: 10,
					flashSaleStock: 10,
					maxQuantityPerUser: 0,
				}],
				isActive: true,
			});
		});

		it('should find ongoing flash sales', async () => {
			const result = await service.findAll(1, 10, 'ongoing', true);
			expect(result.data).toHaveLength(1);
			expect(result.data[0].name).toBe('FS Ongoing');
		});
		// Add more tests for 'upcoming', 'expired', isActive, etc.
	});

	// Thêm tests cho findOne, update, remove, stock adjustments...
});
