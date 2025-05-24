import { Test, TestingModule } from '@nestjs/testing';
import { BrandsService } from '@ecommerce-brands/brands.service';
import { CreateBrandDto } from '@ecommerce-brands/dto/create-brand.dto';
import { UpdateBrandDto } from '@ecommerce-brands/dto/update-brand.dto';
import { BrandDto } from '@ecommerce-brands/dto/brand.dto';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import slugify from 'slugify';
import { PaginatedBrandResponseDto } from '@ecommerce-brands/dto/paginated-brand-response.dto';

// Mock uuid and slugify
jest.mock('uuid', () => ({ v4: jest.fn() }));
jest.mock('slugify');

interface InternalBrand { // Mirror the internal Brand interface
	id: string;
	name: string;
	slug: string;
	description?: string;
	logoUrl?: string;
	websiteUrl?: string;
	countryOfOrigin?: string;
	isActive: boolean;
	createdAt: Date;
	updatedAt: Date;
}

describe('BrandsService (Ecommerce)', () => {
	let service: BrandsService;
	let mockBrandsStore: InternalBrand[];
	let mockUuid: string;
	const currentDate = new Date();

	beforeEach(async () => {
		mockUuid = 'test-brand-uuid-123';
		(uuidv4 as jest.Mock).mockReturnValue(mockUuid);
		(slugify as unknown as jest.Mock).mockImplementation((str: string) => str.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]+/g, ''));


		mockBrandsStore = [
			{
				id: 'uuid-brand1',
				name: 'Apple',
				slug: 'apple',
				isActive: true,
				createdAt: currentDate,
				updatedAt: currentDate,
			},
			{
				id: 'uuid-brand2',
				name: 'Samsung',
				slug: 'samsung',
				isActive: true,
				createdAt: currentDate,
				updatedAt: currentDate,
			},
		];

		const module: TestingModule = await Test.createTestingModule({
			providers: [BrandsService],
		}).compile();

		service = module.get<BrandsService>(BrandsService);
		(service as any).brands = mockBrandsStore; // Inject mock store
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(service).toBeDefined();
	});

	describe('create', () => {
		it('should create a new brand successfully', async () => {
			const createDto: CreateBrandDto = { name: 'Dell', countryOfOrigin: 'USA' };
			const expectedSlug = 'dell';
			(slugify as unknown as jest.Mock).mockReturnValueOnce(expectedSlug);

			const result = await service.create(createDto);
			expect(result).toBeInstanceOf(BrandDto);
			expect(result.id).toEqual(mockUuid);
			expect(result.name).toEqual(createDto.name);
			expect(result.slug).toEqual(expectedSlug);
			expect(mockBrandsStore.find(brand => brand.slug === expectedSlug)).toBeDefined();
		});

		it('should throw ConflictException if brand name already exists', async () => {
			const createDto: CreateBrandDto = { name: 'Apple', slug: 'apple-new' };
			await expect(service.create(createDto)).rejects.toThrow(ConflictException);
		});
	});

	describe('findAll', () => {
		it('should return paginated brands', async () => {
			const result: PaginatedBrandResponseDto = await service.findAll(1, 1);
			expect(result.data).toHaveLength(1);
			expect(result.meta.total).toEqual(mockBrandsStore.length);
		});
	});

	describe('findOne', () => {
		it('should return a brand if found by ID', async () => {
			const id = 'uuid-brand1';
			const result = await service.findOne(id);
			expect(result.id).toEqual(id);
		});

		it('should return a brand if found by slug', async () => {
			const slug = 'samsung';
			const result = await service.findOne(slug);
			expect(result.slug).toEqual(slug);
		});

		it('should throw NotFoundException if brand is not found', async () => {
			await expect(service.findOne('non-existent')).rejects.toThrow(NotFoundException);
		});
	});

	describe('checkBrandExists', () => {
		it('should return true if brand exists', async () => {
			expect(await service.checkBrandExists('uuid-brand1')).toBe(true);
		});
		it('should return false if brand does not exist', async () => {
			expect(await service.checkBrandExists('non-existent-uuid')).toBe(false);
		});
	});


	describe('update', () => {
		it('should update an existing brand', async () => {
			const id = 'uuid-brand1'; // Apple
			const updateDto: UpdateBrandDto = { name: 'Apple Inc.', description: 'Updated description' };
			const expectedNewSlug = 'apple-inc';
			(slugify as unknown as jest.Mock).mockReturnValueOnce(expectedNewSlug);


			const result = await service.update(id, updateDto);
			expect(result.name).toEqual('Apple Inc.');
			expect(result.slug).toEqual(expectedNewSlug);
			expect(result.description).toEqual('Updated description');
		});

		it('should throw NotFoundException if brand to update is not found', async () => {
			await expect(service.update('non-existent', { name: 'Test' })).rejects.toThrow(NotFoundException);
		});
	});

	describe('remove', () => {
		it('should remove a brand successfully', async () => {
			const idToRemove = 'uuid-brand1';
			await service.remove(idToRemove);
			expect(mockBrandsStore.find(brand => brand.id === idToRemove)).toBeUndefined();
		});

		it('should throw NotFoundException if brand to remove is not found', async () => {
			await expect(service.remove('non-existent')).rejects.toThrow(NotFoundException);
		});
	});
});
