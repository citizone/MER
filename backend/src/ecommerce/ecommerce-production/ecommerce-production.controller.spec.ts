import { Test, TestingModule } from '@nestjs/testing';
import { ProductsController } from '@ecommerce-production/ecommerce-production.controller';
import { ProductsService } from '@ecommerce-production/ecommerce-production.service';
import { CreateProductDto } from '@ecommerce-production/dto/create-ecommerce-production.dto';
import { UpdateProductDto } from '@ecommerce-production/dto/update-ecommerce-production.dto';
import { ProductDto } from '@ecommerce-production/dto/ecommerce-product.dto';
import { ConflictException, NotFoundException, ParseUUIDPipe } from '@nestjs/common';

const mockProductsService = {
	create: jest.fn(),
	findAll: jest.fn(),
	findOne: jest.fn(),
	update: jest.fn(),
	remove: jest.fn(),
};

describe('ProductsController', () => {
	let controller: ProductsController;
	let service: ProductsService; // Sẽ là mockProductsService

	const dateNow = new Date();
	const mockProductDto = (partial: Partial<ProductDto>): ProductDto => {
		return new ProductDto({
			id: 'test-product-uuid',
			name: 'Sản phẩm mẫu',
			sku: 'SKU-MOCK',
			price: 100000,
			createdAt: dateNow,
			updatedAt: dateNow,
			...partial,
		});
	};

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			controllers: [ProductsController],
			providers: [
				{
					provide: ProductsService,
					useValue: mockProductsService,
				},
			],
		}).compile();

		controller = module.get<ProductsController>(ProductsController);
		service = module.get<ProductsService>(ProductsService);
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(controller).toBeDefined();
	});

	describe('POST /ecommerce/products (create)', () => {
		it('should create a product and return it', async () => {
			const createDto: CreateProductDto = { name: 'Sản phẩm mới', price: 250000, sku: 'SKU-NEW-01' };
			const expectedResult = mockProductDto({ ...createDto });
			mockProductsService.create.mockResolvedValue(expectedResult);

			const result = await controller.create(createDto);
			expect(mockProductsService.create).toHaveBeenCalledWith(createDto);
			expect(result).toEqual(expectedResult);
		});

		it('should propagate ConflictException from service', async () => {
			const createDto: CreateProductDto = { name: 'Lỗi SP', price: 100, sku: 'SKU-FAIL' };
			mockProductsService.create.mockRejectedValue(new ConflictException());
			await expect(controller.create(createDto)).rejects.toThrow(ConflictException);
		});
	});

	describe('GET /ecommerce/products (findAll)', () => {
		it('should return an array of products', async () => {
			const expectedResultArray = [mockProductDto({ id: 'uuid-1' }), mockProductDto({
				id: 'uuid-2',
				sku: 'SKU-MOCK-2',
			})];
			mockProductsService.findAll.mockResolvedValue(expectedResultArray);

			const result = await controller.findAll(1, 100);
			expect(mockProductsService.findAll).toHaveBeenCalled();
			expect(result).toEqual(expectedResultArray);
		});
	});

	describe('GET /ecommerce/products/:id (findOne)', () => {
		const productId = 'test-product-uuid-1';
		it('should return a single product by ID', async () => {
			const expectedResult = mockProductDto({ id: productId });
			mockProductsService.findOne.mockResolvedValue(expectedResult);

			const result = await controller.findOne(productId);
			expect(mockProductsService.findOne).toHaveBeenCalledWith(productId);
			expect(result).toEqual(expectedResult);
		});

		it('should propagate NotFoundException from service', async () => {
			mockProductsService.findOne.mockRejectedValue(new NotFoundException());
			await expect(controller.findOne(productId)).rejects.toThrow(NotFoundException);
		});
	});

	describe('PATCH /ecommerce/products/:id (update)', () => {
		const productId = 'test-product-uuid-for-update';
		const updateDto: UpdateProductDto = { name: 'Tên đã cập nhật' };

		it('should update a product and return the updated product', async () => {
			const expectedResult = mockProductDto({ id: productId, name: 'Tên đã cập nhật' });
			mockProductsService.update.mockResolvedValue(expectedResult);

			const result = await controller.update(productId, updateDto);
			expect(mockProductsService.update).toHaveBeenCalledWith(productId, updateDto);
			expect(result).toEqual(expectedResult);
		});

		it('should propagate NotFoundException from service for update', async () => {
			mockProductsService.update.mockRejectedValue(new NotFoundException());
			await expect(controller.update(productId, updateDto)).rejects.toThrow(NotFoundException);
		});
	});

	describe('DELETE /ecommerce/products/:id (remove)', () => {
		const productId = 'test-product-uuid-for-delete';
		it('should remove a product and return status 204', async () => {
			mockProductsService.remove.mockResolvedValue(undefined);
			await expect(controller.remove(productId)).resolves.toBeUndefined();
			expect(mockProductsService.remove).toHaveBeenCalledWith(productId);
		});

		it('should propagate NotFoundException from service for remove', async () => {
			mockProductsService.remove.mockRejectedValue(new NotFoundException());
			await expect(controller.remove(productId)).rejects.toThrow(NotFoundException);
		});
	});
});
