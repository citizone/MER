import { Test, TestingModule } from '@nestjs/testing';
import { ProductsService } from '@ecommerce-production/ecommerce-production.service';
import { CreateProductDto } from '@ecommerce-production/dto/create-ecommerce-production.dto';
import { UpdateProductDto } from '@ecommerce-production/dto/update-ecommerce-production.dto';
import { ProductDto } from '@ecommerce-production/dto/ecommerce-product.dto';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';

// Mock uuid
jest.mock('uuid', () => ({
	v4: jest.fn(),
}));

interface InternalProduct { // Phản ánh interface Product nội bộ
	id: string;
	name: string;
	sku: string;
	price: number;
	description?: string;
	createdAt: Date;
	updatedAt: Date;
	// Add other fields from your actual Product interface if they are used in tests
	stockQuantity?: number;
	category?: string;
	tags?: string[];
	images?: { url: string; altText?: string }[];
	weight?: number;
	dimensions?: { length?: number; width?: number; height?: number };
	isActive?: boolean;
}

describe('ProductsService', () => {
	let service: ProductsService;
	let mockProductsStore: InternalProduct[];
	let mockUuid: string;

	beforeEach(async () => {
		mockUuid = 'test-product-uuid-123';
		(uuidv4 as jest.Mock).mockReturnValue(mockUuid);

		mockProductsStore = [
			{
				id: 'uuid-p1',
				name: 'Áo Thun Test',
				sku: 'SKU001',
				price: 100000,
				createdAt: new Date(),
				updatedAt: new Date(),
			},
			{
				id: 'uuid-p2',
				name: 'Quần Jeans Test',
				sku: 'SKU002',
				price: 200000,
				createdAt: new Date(),
				updatedAt: new Date(),
			},
		];

		const module: TestingModule = await Test.createTestingModule({
			providers: [ProductsService],
		}).compile();

		service = module.get<ProductsService>(ProductsService);
		// This line assumes your ProductsService has a public 'products' array or a setter for it.
		// For more robust testing, consider mocking repository methods if using a database.
		(service as any).products = mockProductsStore; // Ghi đè store nội bộ
	});

	it('should be defined', () => {
		expect(service).toBeDefined();
	});

	describe('create', () => {
		it('should create a new product successfully', async () => {
			// Ensure CreateProductDto has all required fields as per its definition
			const createDto: CreateProductDto = { name: 'Sản phẩm mới', price: 150000, sku: 'SKU-NEW' };
			const result = await service.create(createDto);
			expect(result).toBeInstanceOf(ProductDto);
			expect(result.id).toEqual(mockUuid);
			expect(result.sku).toEqual(createDto.sku);
			// Check if the product was added to the mock store
			const newProductInStore = mockProductsStore.find(p => p.sku === createDto.sku);
			expect(newProductInStore).toBeDefined();
			expect(newProductInStore?.name).toEqual(createDto.name);
		});

		it('should throw ConflictException if SKU already exists', async () => {
			const createDto: CreateProductDto = { name: 'Sản phẩm trùng SKU', price: 120000, sku: 'SKU001' };
			await expect(service.create(createDto)).rejects.toThrow(ConflictException);
		});
	});

	describe('findAll', () => {
		it('should return all products', async () => {
			const result = await service.findAll();
			expect(result).toHaveLength(mockProductsStore.length);
			expect(result[0]).toBeInstanceOf(ProductDto);
		});
	});

	describe('findOne', () => {
		it('should return a product if found by ID', async () => {
			const id = 'uuid-p1';
			const result = await service.findOne(id);
			expect(result).toBeInstanceOf(ProductDto);
			expect(result.id).toEqual(id);
		});

		it('should throw NotFoundException if product ID is not found', async () => {
			await expect(service.findOne('non-existent-id')).rejects.toThrow(NotFoundException);
		});
	});

	describe('findOneBySku', () => {
		it('should return a product if found by SKU', async () => {
			const sku = 'SKU001';
			const result = await service.findOneBySku(sku);
			expect(result).not.toBeNull();
			expect(result?.sku).toEqual(sku);
		});

		it('should return null if product SKU is not found', async () => {
			const result = await service.findOneBySku('NON-EXISTENT-SKU');
			expect(result).toBeNull();
		});
	});

	describe('update', () => {
		it('should update an existing product', async () => {
			const id = 'uuid-p1';
			const updateDto: UpdateProductDto = { name: 'Áo Thun Đã Cập Nhật', price: 110000 };
			// Pass updateDto directly. The service.update method expects UpdateProductDto.
			const result = await service.update(id, updateDto);
			expect(result.name).toEqual('Áo Thun Đã Cập Nhật');
			expect(result.price).toEqual(110000);
			const updatedProductInStore = mockProductsStore.find(p => p.id === id);
			expect(updatedProductInStore?.name).toEqual('Áo Thun Đã Cập Nhật');
			expect(updatedProductInStore?.price).toEqual(110000);
		});

		it('should throw NotFoundException if product to update is not found', async () => {
			const updateDto: UpdateProductDto = { name: 'Sản phẩm ma' };
			// Pass updateDto directly
			await expect(service.update('non-existent-id', updateDto)).rejects.toThrow(NotFoundException);
		});

		it('should throw ConflictException if updated SKU already exists for another product', async () => {
			const idToUpdate = 'uuid-p1'; // Current SKU is SKU001
			const updateDto: UpdateProductDto = { sku: 'SKU002' }; // SKU of another existing product
			// Pass updateDto directly
			await expect(service.update(idToUpdate, updateDto)).rejects.toThrow(ConflictException);
		});

		it('should allow updating SKU to the same SKU for the product being updated', async () => {
			const id = 'uuid-p1';
			const updateDto: UpdateProductDto = { sku: 'SKU001' }; // Current SKU
			// Pass updateDto directly
			const result = await service.update(id, updateDto);
			expect(result.sku).toEqual('SKU001');
		});
	});

	describe('remove', () => {
		it('should remove a product successfully', async () => {
			const idToRemove = 'uuid-p1';
			const initialLength = mockProductsStore.length;
			await service.remove(idToRemove);
			expect(mockProductsStore.length).toBe(initialLength - 1);
			expect(mockProductsStore.find(p => p.id === idToRemove)).toBeUndefined();
		});

		it('should throw NotFoundException if product to remove is not found', async () => {
			await expect(service.remove('non-existent-id')).rejects.toThrow(NotFoundException);
		});
	});
});
