import { Test, TestingModule } from '@nestjs/testing';
import { BrandsController } from '@ecommerce-brands/brands.controller';
import { BrandsService } from '@ecommerce-brands/brands.service';
import { CreateBrandDto } from '@ecommerce-brands/dto/create-brand.dto';
import { UpdateBrandDto } from '@ecommerce-brands/dto/update-brand.dto';
import { BrandDto } from '@ecommerce-brands/dto/brand.dto';
import { PaginatedBrandResponseDto } from '@ecommerce-brands/dto/paginated-brand-response.dto';
import { ConflictException, NotFoundException, HttpStatus } from '@nestjs/common';

const mockBrandsService = {
	create: jest.fn(),
	findAll: jest.fn(),
	findOne: jest.fn(),
	update: jest.fn(),
	remove: jest.fn(),
};

describe('BrandsController (Ecommerce)', () => {
	let controller: BrandsController;

	const dateNow = new Date();
	const mockBrandDto = (partial: Partial<BrandDto>): BrandDto => {
		return new BrandDto({
			id: 'test-ecom-brand-uuid',
			name: 'Thương Hiệu Mẫu',
			slug: 'thuong-hieu-mau',
			isActive: true,
			createdAt: dateNow,
			updatedAt: dateNow,
			...partial,
		});
	};

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			controllers: [BrandsController],
			providers: [
				{
					provide: BrandsService,
					useValue: mockBrandsService,
				},
			],
		}).compile();

		controller = module.get<BrandsController>(BrandsController);
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(controller).toBeDefined();
	});

	describe('POST /ecommerce/brands (create)', () => {
		it('should create a brand and return it', async () => {
			const createDto: CreateBrandDto = { name: 'Thương Hiệu Mới', slug: 'thuong-hieu-moi' };
			const expectedResult = mockBrandDto({ name: createDto.name, slug: createDto.slug });
			mockBrandsService.create.mockResolvedValue(expectedResult);

			const result = await controller.create(createDto);
			expect(mockBrandsService.create).toHaveBeenCalledWith(createDto);
			expect(result).toEqual(expectedResult);
		});
	});

	describe('GET /ecommerce/brands (findAll)', () => {
		it('should return a paginated list of brands', async () => {
			const expectedResponse: PaginatedBrandResponseDto = {
				data: [mockBrandDto({ id: 'uuid1', name: 'Brand 1', slug: 'brand-1' })],
				meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
			};
			mockBrandsService.findAll.mockResolvedValue(expectedResponse);

			const result = await controller.findAll(1, 10, undefined, undefined);
			expect(mockBrandsService.findAll).toHaveBeenCalledWith(1, 10, undefined, undefined);
			expect(result).toEqual(expectedResponse);
		});
	});

	// Thêm các test khác cho findOne, update, remove
});
