import { Test, TestingModule } from '@nestjs/testing';
import { BlogCategoriesController } from '@blogs-categories/categories.controller';
import { BlogCategoriesService } from '@blogs-categories/categories.service';
import { CreateBlogCategoryDto } from '@blogs-categories/dto/create-blog-category.dto';
import { PaginatedBlogCategoryResponseDto } from '@blogs-categories/dto/paginated-blog-category-response.dto';

const mockCategoriesService = {
	create: jest.fn(),
	findAll: jest.fn(),
	findOne: jest.fn(),
	update: jest.fn(),
	remove: jest.fn(),
};

describe('BlogCategoriesController', () => {
	let controller: BlogCategoriesController;

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			controllers: [BlogCategoriesController],
			providers: [
				{ provide: BlogCategoriesService, useValue: mockCategoriesService },
			],
		}).compile();

		controller = module.get<BlogCategoriesController>(BlogCategoriesController);
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(controller).toBeDefined();
	});

	describe('create', () => {
		it('should call service.create with dto', async () => {
			const dto: CreateBlogCategoryDto = { name: 'New Category' };
			const mockResult = { id: '1', slug: 'new-category', ...dto, createdAt: new Date(), updatedAt: new Date() };
			mockCategoriesService.create.mockResolvedValue(mockResult);
			await controller.create(dto);
			expect(mockCategoriesService.create).toHaveBeenCalledWith(dto);
		});
	});

	describe('findAll', () => {
		it('should call service.findAll with query params', async () => {
			const mockResponse: PaginatedBlogCategoryResponseDto = {
				data: [],
				meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
			};
			mockCategoriesService.findAll.mockResolvedValue(mockResponse);
			await controller.findAll(1, 10, 'search', 'parent');
			expect(mockCategoriesService.findAll).toHaveBeenCalledWith(1, 10, 'search', 'parent');
		});
	});
	// Thêm các test khác cho findOne, update, remove...
});
