import { Test, TestingModule } from '@nestjs/testing';
import { CategoriesService } from '@ecommerce-category/categories.service';
import { CreateCategoryDto } from '@ecommerce-category/dto/create-category.dto';
import { UpdateCategoryDto } from '@ecommerce-category/dto/update-category.dto';
import { CategoryDto } from '@ecommerce-category/dto/category.dto';
import { ConflictException, NotFoundException, BadRequestException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import slugify from 'slugify';

jest.mock('uuid', () => ({ v4: jest.fn() }));
jest.mock('slugify'); // Mock slugify

interface InternalCategory {
	id: string;
	name: string;
	slug: string;
	description?: string;
	imageUrl?: string;
	parentCategoryId?: string | null;
	createdAt: Date;
	updatedAt: Date;
}

describe('CategoriesService', () => {
	let service: CategoriesService;
	let mockCategoriesStore: InternalCategory[];
	let mockUuid: string;
	let mockSlug: string;

	beforeEach(async () => {
		mockUuid = 'test-category-uuid-123';
		mockSlug = 'test-category-slug';
		(uuidv4 as jest.Mock).mockReturnValue(mockUuid);
		(slugify as unknown as jest.Mock).mockImplementation((str: string) => str.toLowerCase().replace(/\s+/g, '-'));


		mockCategoriesStore = [
			{
				id: 'uuid-cat1',
				name: 'Điện Tử',
				slug: 'dien-tu',
				createdAt: new Date(),
				updatedAt: new Date(),
				parentCategoryId: null,
			},
			{
				id: 'uuid-cat2',
				name: 'Thời Trang',
				slug: 'thoi-trang',
				createdAt: new Date(),
				updatedAt: new Date(),
				parentCategoryId: null,
			},
		];

		const module: TestingModule = await Test.createTestingModule({
			providers: [CategoriesService],
		}).compile();

		service = module.get<CategoriesService>(CategoriesService);
		(service as any).categories = mockCategoriesStore;
	});

	it('should be defined', () => {
		expect(service).toBeDefined();
	});

	describe('create', () => {
		it('should create a new category successfully', async () => {
			const createDto: CreateCategoryDto = { name: 'Sách Mới' };
			const expectedSlug = slugify(createDto.name);
			(slugify as unknown as jest.Mock).mockReturnValueOnce(expectedSlug); // Đảm bảo slugify trả về giá trị mong đợi

			const result = await service.create(createDto);
			expect(result).toBeInstanceOf(CategoryDto);
			expect(result.id).toEqual(mockUuid);
			expect(result.name).toEqual(createDto.name);
			expect(result.slug).toEqual(expectedSlug);
			expect(mockCategoriesStore.find(c => c.slug === expectedSlug)).toBeDefined();
		});

		it('should create a category with a provided slug', async () => {
			const createDto: CreateCategoryDto = { name: 'Đồ Gia Dụng', slug: 'do-gia-dung-custom' };
			const expectedSlug = slugify(createDto.slug!);
			(slugify as unknown as jest.Mock).mockReturnValueOnce(expectedSlug);

			const result = await service.create(createDto);
			expect(result.slug).toEqual(expectedSlug);
		});


		it('should throw ConflictException if category name already exists', async () => {
			const createDto: CreateCategoryDto = { name: 'Điện Tử' }; // Tên đã tồn tại
			await expect(service.create(createDto)).rejects.toThrow(ConflictException);
		});

		it('should throw BadRequestException if parentCategoryId does not exist', async () => {
			const createDto: CreateCategoryDto = {
				name: 'Laptop Gaming',
				parentCategoryId: 'non-existent-parent-uuid',
			};
			await expect(service.create(createDto)).rejects.toThrow(BadRequestException);
		});

		it('should create a sub-category successfully', async () => {
			const parentId = 'uuid-cat1'; // ID của 'Điện Tử'
			const createDto: CreateCategoryDto = { name: 'Điện Thoại', parentCategoryId: parentId };
			const expectedSlug = slugify(createDto.name);
			(slugify as unknown as jest.Mock).mockReturnValueOnce(expectedSlug);


			const result = await service.create(createDto);
			expect(result.parentCategoryId).toEqual(parentId);
		});
	});

	describe('findAll', () => {
		it('should return paginated categories', async () => {
			const result = await service.findAll(1, 1);
			expect(result.data).toHaveLength(1);
			expect(result.meta.total).toEqual(2);
			expect(result.meta.totalPages).toEqual(2);
		});

		it('should filter by parentId "null" for root categories', async () => {
			// Thêm một danh mục con để kiểm tra
			mockCategoriesStore.push({
				id: 'uuid-cat-child',
				name: 'Điện thoại',
				slug: 'dien-thoai',
				parentCategoryId: 'uuid-cat1',
				createdAt: new Date(),
				updatedAt: new Date(),
			});
			const result = await service.findAll(1, 10, undefined, 'null');
			expect(result.data.length).toBe(2); // Chỉ có 2 danh mục gốc
			result.data.forEach(cat => expect(cat.parentCategoryId).toBeNull());
		});

		it('should filter by a specific parentId for child categories', async () => {
			const parentId = 'uuid-cat1';
			mockCategoriesStore.push({
				id: 'uuid-cat-child1',
				name: 'Điện thoại',
				slug: 'dien-thoai',
				parentCategoryId: parentId,
				createdAt: new Date(),
				updatedAt: new Date(),
			});
			mockCategoriesStore.push({
				id: 'uuid-cat-child2',
				name: 'Máy tính bảng',
				slug: 'may-tinh-bang',
				parentCategoryId: parentId,
				createdAt: new Date(),
				updatedAt: new Date(),
			});

			const result = await service.findAll(1, 10, undefined, parentId);
			expect(result.data.length).toBe(2);
			result.data.forEach(cat => expect(cat.parentCategoryId).toEqual(parentId));
		});
	});

	describe('findOne', () => {
		it('should return a category if found by ID', async () => {
			const id = 'uuid-cat1';
			const result = await service.findOne(id);
			expect(result).toBeInstanceOf(CategoryDto);
			expect(result.id).toEqual(id);
		});

		it('should return a category if found by slug', async () => {
			const slug = 'thoi-trang';
			const result = await service.findOne(slug);
			expect(result).toBeInstanceOf(CategoryDto);
			expect(result.slug).toEqual(slug);
		});

		it('should throw NotFoundException if category is not found', async () => {
			await expect(service.findOne('non-existent')).rejects.toThrow(NotFoundException);
		});
	});

	describe('checkCategoryExists', () => {
		it('should return true if category exists', async () => {
			const exists = await service.checkCategoryExists('uuid-cat1');
			expect(exists).toBe(true);
		});
		it('should return false if category does not exist', async () => {
			const exists = await service.checkCategoryExists('non-existent-uuid');
			expect(exists).toBe(false);
		});
	});


	describe('update', () => {
		it('should update an existing category', async () => {
			const id = 'uuid-cat1';
			const updateDto: UpdateCategoryDto = { name: 'Điện Tử & Công Nghệ', slug: 'dien-tu-cong-nghe-moi' };
			const result = await service.update(id, updateDto);
			expect(result.name).toEqual('Điện Tử & Công Nghệ');
			expect(result.slug).toEqual(slugify(updateDto.slug!));
		});

		it('should throw NotFoundException if category to update is not found', async () => {
			await expect(service.update('non-existent', { name: 'Test' })).rejects.toThrow(NotFoundException);
		});

		it('should throw ConflictException if updated name already exists', async () => {
			const id = 'uuid-cat1';
			const updateDto: UpdateCategoryDto = { name: 'Thời Trang' }; // Tên của uuid-cat2
			await expect(service.update(id, updateDto)).rejects.toThrow(ConflictException);
		});

		it('should throw BadRequestException if trying to set parentCategoryId to itself', async () => {
			const id = 'uuid-cat1';
			const updateDto: UpdateCategoryDto = { parentCategoryId: id };
			await expect(service.update(id, updateDto)).rejects.toThrow(BadRequestException);
		});
	});

	describe('remove', () => {
		it('should remove a category successfully if it has no children', async () => {
			const idToRemove = 'uuid-cat2'; // 'Thời Trang' không có con
			await service.remove(idToRemove);
			expect(mockCategoriesStore.find(c => c.id === idToRemove)).toBeUndefined();
		});

		it('should throw NotFoundException if category to remove is not found', async () => {
			await expect(service.remove('non-existent')).rejects.toThrow(NotFoundException);
		});

		it('should throw BadRequestException if category has children', async () => {
			const parentId = 'uuid-cat1'; // 'Điện Tử'
			// Thêm một danh mục con cho 'Điện Tử'
			mockCategoriesStore.push({
				id: 'uuid-child',
				name: 'Điện thoại',
				slug: 'dien-thoai',
				parentCategoryId: parentId,
				createdAt: new Date(),
				updatedAt: new Date(),
			});
			await expect(service.remove(parentId)).rejects.toThrow(BadRequestException);
		});
	});
});
