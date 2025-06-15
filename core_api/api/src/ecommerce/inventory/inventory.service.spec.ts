import { Test, TestingModule } from '@nestjs/testing';
import { InventoryService } from '@ecommerce-inventory/inventory.service';
import { ProductsService } from '@ecommerce-production/production.service';
import { AdjustStockDto } from '@ecommerce-inventory/dto/update-inventory.dto';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';

jest.mock('uuid', () => ({ v4: jest.fn() }));

const mockProductsService = {
	findOne: jest.fn(),
	// findOneBySku: jest.fn(), // Nếu seeder dùng SKU
};

describe('InventoryService', () => {
	let service: InventoryService;
	let productsService: ProductsService;
	let mockUuid: string;

	beforeEach(async () => {
		mockUuid = 'mock-inventory-uuid';
		(uuidv4 as jest.Mock).mockReturnValue(mockUuid);

		const module: TestingModule = await Test.createTestingModule({
			providers: [
				InventoryService,
				{ provide: ProductsService, useValue: mockProductsService },
			],
		}).compile();

		service = module.get<InventoryService>(InventoryService);
		productsService = module.get<ProductsService>(ProductsService);
		(service as any).inventoryItems = []; // Reset store
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(service).toBeDefined();
	});

	describe('createInitialInventory', () => {
		const productId = 'product-uuid-1';
		const mockProduct = { id: productId, name: 'Test Product', sku: 'SKU123' };

		it('should create initial inventory for a product', async () => {
			mockProductsService.findOne.mockResolvedValue(mockProduct);
			const result = await service.createInitialInventory(productId, 50);
			expect(result.product.id).toEqual(productId);
			expect(result.stockQuantity).toEqual(50);
			expect(result.id).toEqual(mockUuid);
			expect((service as any).inventoryItems).toHaveLength(1);
		});

		it('should throw BadRequestException if product does not exist', async () => {
			mockProductsService.findOne.mockRejectedValue(new NotFoundException());
			await expect(service.createInitialInventory('non-existent-product', 10)).rejects.toThrow(BadRequestException);
		});

		it('should log warning and return existing if inventory already exists (current logic)', async () => {
			mockProductsService.findOne.mockResolvedValue(mockProduct);
			await service.createInitialInventory(productId, 50); // Create first time
			const loggerSpy = jest.spyOn((service as any).logger, 'warn');
			const result = await service.createInitialInventory(productId, 30); // Attempt to create again
			expect(loggerSpy).toHaveBeenCalled();
			expect(result.stockQuantity).toEqual(50); // Should return the existing one
			expect((service as any).inventoryItems).toHaveLength(1); // Store should not grow
		});
	});

	describe('adjustStock', () => {
		const productId = 'product-uuid-1';
		const initialStock = 20;

		beforeEach(async () => {
			// Setup initial inventory
			mockProductsService.findOne.mockResolvedValue({ id: productId, name: 'Test Product', sku: 'SKU123' });
			await service.createInitialInventory(productId, initialStock);
			// Reset mockUuid if createInitialInventory uses it and you need a different one for other tests
			(uuidv4 as jest.Mock).mockReturnValue('another-uuid');
		});

		it('should increase stock quantity', async () => {
			const adjustDto: AdjustStockDto = { adjustment: 10 };
			const result = await service.adjustStock(productId, adjustDto);
			expect(result.stockQuantity).toEqual(initialStock + 10);
		});

		it('should decrease stock quantity', async () => {
			const adjustDto: AdjustStockDto = { adjustment: -5 };
			const result = await service.adjustStock(productId, adjustDto);
			expect(result.stockQuantity).toEqual(initialStock - 5);
		});

		it('should throw BadRequestException if stock goes negative', async () => {
			const adjustDto: AdjustStockDto = { adjustment: -(initialStock + 1) };
			await expect(service.adjustStock(productId, adjustDto)).rejects.toThrow(BadRequestException);
		});

		it('should create inventory if not found and adjustment is positive', async () => {
			const newProductId = 'new-product-uuid';
			mockProductsService.findOne.mockResolvedValueOnce({ id: newProductId, name: 'New Product', sku: 'SKUNEW' }); // For createInitialInventory call
			const adjustDto: AdjustStockDto = { adjustment: 5 };
			const result = await service.adjustStock(newProductId, adjustDto);
			expect(result.productId).toEqual(newProductId);
			expect(result.stockQuantity).toEqual(5);
			expect((service as any).inventoryItems.find(inv => inv.productId === newProductId)).toBeDefined();
		});

		it('should throw NotFoundException if inventory not found and adjustment is not positive', async () => {
			const adjustDto: AdjustStockDto = { adjustment: -5 };
			await expect(service.adjustStock('non-existent-for-negative-adj', adjustDto)).rejects.toThrow(NotFoundException);
		});
	});
	// Thêm tests cho getInventoryForProduct, findAll, updateInventoryDetails, removeInventoryForProduct
});
