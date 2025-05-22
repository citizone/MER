import { Test, TestingModule } from '@nestjs/testing';
import { FaqItemsController } from '@faqs-items/items.controller';
import { FaqItemsService } from '@faqs-items/items.service';
import { CreateFaqItemDto } from '@faqs-items/dto/create-faq-item.dto';

const mockFaqItemsService = {
	create: jest.fn(),
	findAll: jest.fn(),
	findOne: jest.fn(),
	update: jest.fn(),
	remove: jest.fn(),
};

describe('FaqItemsController', () => {
	let controller: FaqItemsController;

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			controllers: [FaqItemsController],
			providers: [{ provide: FaqItemsService, useValue: mockFaqItemsService }],
		}).compile();

		controller = module.get<FaqItemsController>(FaqItemsController);
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(controller).toBeDefined();
	});

	describe('create', () => {
		it('should call service.create with dto', async () => {
			const dto: CreateFaqItemDto = { question: 'New Question?', answer: 'New Answer.', faqCategoryId: 'cat-id' };
			const mockResult = {
				id: '1', ...dto,
				createdAt: new Date(),
				updatedAt: new Date(),
				isActive: true,
				sortOrder: 0,
			};
			mockFaqItemsService.create.mockResolvedValue(mockResult);
			await controller.create(dto);
			expect(mockFaqItemsService.create).toHaveBeenCalledWith(dto);
		});
	});
	// Thêm tests khác
});
