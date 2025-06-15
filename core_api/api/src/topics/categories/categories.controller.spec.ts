import { Test, TestingModule } from '@nestjs/testing';
import { TopicCategoriesController } from '@topics-topics-category/categories.controller';
import { TopicCategoriesService } from '@topics-topics-category/categories.service';
import { CreateTopicCategoryDto } from '@topics-topics-category/dto/create-topic-category.dto';

const mockCategoriesService = {
	create: jest.fn(),
	findAll: jest.fn(),
	findOne: jest.fn(),
	update: jest.fn(),
	remove: jest.fn(),
};

describe('TopicCategoriesController', () => {
	let controller: TopicCategoriesController;

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			controllers: [TopicCategoriesController],
			providers: [{ provide: TopicCategoriesService, useValue: mockCategoriesService }],
		}).compile();

		controller = module.get<TopicCategoriesController>(TopicCategoriesController);
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(controller).toBeDefined();
	});

	describe('create', () => {
		it('should call service.create with dto', async () => {
			const dto: CreateTopicCategoryDto = { name: 'New Topic Cat' };
			const mockResult = { id: '1', slug: 'new-topic-cat', ...dto, createdAt: new Date(), updatedAt: new Date() };
			mockCategoriesService.create.mockResolvedValue(mockResult);
			await controller.create(dto);
			expect(mockCategoriesService.create).toHaveBeenCalledWith(dto);
		});
	});
	// Thêm tests khác
});
