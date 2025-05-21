import { Test, TestingModule } from '@nestjs/testing';
import { CategoriesController } from '@ecommerce-category/categories.controller';
import { CategoriesService } from '@ecommerce-category/categories.service';
import { CreateCategoryDto } from '@ecommerce-category/dto/create-category.dto';
import { UpdateCategoryDto } from '@ecommerce-category/dto/update-category.dto';
import { CategoryDto } from '@ecommerce-category/dto/category.dto';
import { PaginatedCategoryResponseDto } from '@ecommerce-category/dto/paginated-category-response.dto';
import { ConflictException, NotFoundException, HttpStatus, BadRequestException } from '@nestjs/common';

const mockCategoriesService = {
	create: jest.fn(),
	findAll: jest.fn(),
	findOne: jest.fn(),
	update: jest.fn(),
	remove: jest.fn(),
};

describe('CategoriesController', () => {
	let controller: CategoriesController;
	// let service: CategoriesService; // Không cần thiết vì đã có mockCategoriesService

	const dateNow = new Date();
	const mockCategoryDto = (partial: Partial<CategoryDto>): CategoryDto => {
		return new CategoryDto({
			id: 'test-cat-uuid',
			name: 'Danh mục mẫu',
			slug: 'danh-muc-mau',
			createdAt: dateNow,
			updatedAt: dateNow,
			...partial,
		});
	};

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			controllers: [CategoriesController],
			providers: [
				{
					provide: CategoriesService,
					useValue: mockCategoriesService,
				},
			],
		}).compile();

		controller = module.get<CategoriesController>(CategoriesController);
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(controller).toBeDefined();
	});

	describe('POST /ecommerce/categories (create)', () => {
		it('should create a category and return it', async () => {
			const createDto: CreateCategoryDto = { name: 'Danh mục mới' };
			const expectedResult = mockCategoryDto({ name: createDto.name, slug: 'danh-muc-moi' });
			mockCategoriesService.create.mockResolvedValue(expectedResult);

			const result = await controller.create(createDto);
			expect(mockCategoriesService.create).toHaveBeenCalledWith(createDto);
			expect(result).toEqual(expectedResult);
		});

		it('should propagate ConflictException from service', async () => {
			const createDto: CreateCategoryDto = { name: 'Lỗi DM' };
			mockCategoriesService.create.mockRejectedValue(new ConflictException());
			await expect(controller.create(createDto)).rejects.toThrow(ConflictException);
		});
	});

	describe('GET /ecommerce/categories (findAll)', () => {
		it('should return a paginated list of categories', async () => {
			const expectedResponse: PaginatedCategoryResponseDto = {
				data: [mockCategoryDto({ id: 'uuid1', name: 'DM 1', slug: 'dm-1' })],
				meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
			};
			mockCategoriesService.findAll.mockResolvedValue(expectedResponse);

			const result = await controller.findAll(1, 10, undefined, undefined);
			expect(mockCategoriesService.findAll).toHaveBeenCalledWith(1, 10, undefined, undefined);
			expect(result).toEqual(expectedResponse);
		});
	});

	describe('GET /ecommerce/categories/:idOrSlug (findOne)', () => {
		const idOrSlug = 'danh-muc-mau';
		it('should return a single category', async () => {
			const expectedResult = mockCategoryDto({ slug: idOrSlug });
			mockCategoriesService.findOne.mockResolvedValue(expectedResult);

			const result = await controller.findOne(idOrSlug);
			expect(mockCategoriesService.findOne).toHaveBeenCalledWith(idOrSlug);
			expect(result).toEqual(expectedResult);
		});

		it('should propagate NotFoundException from service', async () => {
			mockCategoriesService.findOne.mockRejectedValue(new NotFoundException());
			await expect(controller.findOne(idOrSlug)).rejects.toThrow(NotFoundException);
		});
	});

	describe('PATCH /ecommerce/categories/:id (update)', () => {
		const categoryId = 'test-cat-uuid-for-update';
		const updateDto: UpdateCategoryDto = { name: 'Tên DM đã cập nhật' };

		it('should update a category and return it', async () => {
			const expectedResult = mockCategoryDto({ id: categoryId, name: 'Tên DM đã cập nhật' });
			mockCategoriesService.update.mockResolvedValue(expectedResult);

			const result = await controller.update(categoryId, updateDto);
			expect(mockCategoriesService.update).toHaveBeenCalledWith(categoryId, updateDto);
			expect(result).toEqual(expectedResult);
		});

		it('should propagate NotFoundException from service for update', async () => {
			mockCategoriesService.update.mockRejectedValue(new NotFoundException());
			await expect(controller.update(categoryId, updateDto)).rejects.toThrow(NotFoundException);
		});
	});

	describe('DELETE /ecommerce/categories/:id (remove)', () => {
		const categoryId = 'test-cat-uuid-for-delete';
		it('should remove a category and return status 204', async () => {
			mockCategoriesService.remove.mockResolvedValue(undefined);
			await expect(controller.remove(categoryId)).resolves.toBeUndefined();
			expect(mockCategoriesService.remove).toHaveBeenCalledWith(categoryId);
		});

		it('should propagate NotFoundException from service for remove', async () => {
			mockCategoriesService.remove.mockRejectedValue(new NotFoundException());
			await expect(controller.remove(categoryId)).rejects.toThrow(NotFoundException);
		});

		it('should propagate BadRequestException if category cannot be removed', async () => {
			mockCategoriesService.remove.mockRejectedValue(new BadRequestException('Cannot delete category with children.'));
			await expect(controller.remove(categoryId)).rejects.toThrow(BadRequestException);
		});
	});
});
