import { Test, TestingModule } from '@nestjs/testing';
import { FaqCategoriesController } from '@faqs/categories/categories.controller';
import { FaqCategoriesService } from '@faqs-categories/categories.service';
import { CreateFaqCategoryDto } from '@faqs-categories/dto/create-faq-category.dto';

const mockCategoriesService = {
	create: jest.fn(),
	findAll: jest.fn(),
	findOne: jest.fn(),
	update: jest.fn(),
	remove: jest.fn(),
};

describe('FaqsCategoryController', () => {
	let controller: FaqCategoriesController;

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			controllers: [FaqCategoriesController],
			providers: [{ provide: FaqCategoriesService, useValue: mockCategoriesService }],
		}).compile();

		controller = module.get<FaqCategoriesController>(FaqCategoriesController);
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(controller).toBeDefined();
	});

	describe('create', () => {
		it('should call service.create with dto', async () => {
			const dto: CreateFaqCategoryDto = {
				name: 'New FAQ Category',
				createdAt: new Date(),
				updatedAt: new Date(),
			};
			const mockResult = {
				id: '1',
				slug: 'new-faq-category', ...dto,
				createdAt: new Date(),
				updatedAt: new Date(),
				sortOrder: 0,
			};
			mockCategoriesService.create.mockResolvedValue(mockResult);
			await controller.create(dto);
			expect(mockCategoriesService.create).toHaveBeenCalledWith(dto);
		});
	});
	// Thêm các test khác
});
