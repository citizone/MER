import { Test, TestingModule } from '@nestjs/testing';
import { BlogCategoriesService } from '@blogs-categories/categories.service';
import { CreateBlogCategoryDto } from '@blogs-categories/dto/create-blog-category.dto';
import { ConflictException, NotFoundException, BadRequestException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import slugify from 'slugify';

jest.mock('uuid', () => ({ v4: jest.fn() }));
jest.mock('slugify');

describe('BlogCategoriesService', () => {
	let service: BlogCategoriesService;
	let mockUuid: string;

	beforeEach(async () => {
		mockUuid = 'mock-uuid-value';
		(uuidv4 as jest.Mock).mockReturnValue(mockUuid);
		(slugify as unknown as jest.Mock).mockImplementation((str: string) => str.toLowerCase().replace(/\s+/g, '-'));


		const module: TestingModule = await Test.createTestingModule({
			providers: [BlogCategoriesService],
		}).compile();

		service = module.get<BlogCategoriesService>(BlogCategoriesService);
		(service as any).categories = []; // Reset store cho mỗi test
	});

	it('should be defined', () => {
		expect(service).toBeDefined();
	});

	describe('create', () => {
		it('should create a category', async () => {
			const dto: CreateBlogCategoryDto = { name: 'Test Category' };
			const result = await service.create(dto);
			expect(result.name).toEqual(dto.name);
			expect(result.id).toEqual(mockUuid);
			expect(result.slug).toEqual('test-category');
			expect((service as any).categories).toHaveLength(1);
		});

		it('should throw ConflictException if name exists', async () => {
			await service.create({ name: 'Test Category' });
			await expect(service.create({ name: 'Test Category' })).rejects.toThrow(ConflictException);
		});

		it('should throw BadRequestException if parentCategoryId does not exist', async () => {
			const dto: CreateBlogCategoryDto = { name: 'Sub Category', parentCategoryId: 'non-existent-parent-uuid' };
			await expect(service.create(dto)).rejects.toThrow(BadRequestException);
		});
	});

	// Thêm các test khác cho findAll, findOne, update, remove...
});
