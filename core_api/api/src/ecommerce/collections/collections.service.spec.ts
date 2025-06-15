import { Test, TestingModule } from '@nestjs/testing';
import { CollectionsService } from '@ecommerce-collections/collections.service';
import { ProductsService } from '@ecommerce-production/production.service';
import { CreateCollectionDto } from '@ecommerce-collections/dto/create-collection.dto';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import slugify from 'slugify';

jest.mock('uuid', () => ({ v4: jest.fn() }));
jest.mock('slugify');

const mockProductsService = {
	findOne: jest.fn(),
	// findOneBySku: jest.fn(), // Nếu seeder dùng SKU
};

describe('CollectionsService (Ecommerce)', () => {
	let service: CollectionsService;
	let productsService: ProductsService;
	let mockUuid: string;

	beforeEach(async () => {
		mockUuid = 'mock-collection-uuid';
		(uuidv4 as jest.Mock).mockReturnValue(mockUuid);
		(slugify as unknown as jest.Mock).mockImplementation((str: string) => str.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]+/g, ''));


		const module: TestingModule = await Test.createTestingModule({
			providers: [
				CollectionsService,
				{ provide: ProductsService, useValue: mockProductsService },
			],
		}).compile();

		service = module.get<CollectionsService>(CollectionsService);
		productsService = module.get<ProductsService>(ProductsService);
		(service as any).collections = []; // Reset store
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(service).toBeDefined();
	});

	describe('create', () => {
		const productId1 = 'prod-uuid-1';
		const mockProduct1 = { id: productId1, name: 'Test Product 1', sku: 'SKU1' };
		const createDtoBase: CreateCollectionDto = {
			name: 'Test Collection',
			productIds: [productId1],
		};

		it('should create a collection successfully', async () => {
			mockProductsService.findOne.mockResolvedValue(mockProduct1);
			const result = await service.create(createDtoBase);
			expect(result.name).toEqual(createDtoBase.name);
			expect(result.id).toEqual(mockUuid);
			expect(result.productIds).toEqual([productId1]); // mapCollectionToDto sẽ populate products, còn service lưu productIds
			expect((service as any).collections[0].productIds).toEqual([productId1]);
		});

		it('should throw BadRequestException if a productId does not exist', async () => {
			mockProductsService.findOne.mockRejectedValueOnce(new NotFoundException());
			await expect(service.create(createDtoBase)).rejects.toThrow(BadRequestException);
		});
	});

	// Thêm tests cho findAll, findOne, update, remove, add/removeProductToCollection...
});
