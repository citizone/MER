import { Test, TestingModule } from '@nestjs/testing';
import { TopicItemsController } from '@topics-topics/items.controller';
import { TopicItemsService } from '@topics-topics/items.service';
import { CreateTopicItemDto } from '@topics-topics/dto/create-topic-item.dto';

const mockItemsService = {
	create: jest.fn(),
	findAll: jest.fn(),
	findOne: jest.fn(),
	update: jest.fn(),
	remove: jest.fn(),
};

describe('TopicItemsController', () => {
	let controller: TopicItemsController;

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			controllers: [TopicItemsController],
			providers: [{ provide: TopicItemsService, useValue: mockItemsService }],
		}).compile();

		controller = module.get<TopicItemsController>(TopicItemsController);
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(controller).toBeDefined();
	});

	describe('create', () => {
		it('should call service.create with dto', async () => {
			const dto: CreateTopicItemDto = { title: 'New Item', content: 'Content', topicCategoryId: 'cat-id' };
			const mockResult = {
				id: '1',
				slug: 'new-item', ...dto,
				createdAt: new Date(),
				updatedAt: new Date(),
				status: 'draft',
			};
			mockItemsService.create.mockResolvedValue(mockResult);
			await controller.create(dto);
			expect(mockItemsService.create).toHaveBeenCalledWith(dto);
		});
	});
	// Thêm tests khác
});
