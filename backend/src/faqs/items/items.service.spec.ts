import { Test, TestingModule } from '@nestjs/testing';
import { FaqItemsService } from '@faqs-items/items.service';
import { FaqCategoriesService } from '@faqs-categories/categories.service';
import { CreateFaqItemDto } from '@faqs-items/dto/create-faq-item.dto';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';

jest.mock('uuid', () => ({ v4: jest.fn() }));

const mockCategoriesService = {
	findOne: jest.fn(),
	checkCategoryExists: jest.fn(),
};

describe('FaqItemsService', () => {
	let service: FaqItemsService;
	let categoriesService: FaqCategoriesService;
	let mockUuid: string;

	beforeEach(async () => {
		mockUuid = 'mock-faq-item-uuid';
		(uuidv4 as jest.Mock).mockReturnValue(mockUuid);

		const module: TestingModule = await Test.createTestingModule({
			providers: [
				FaqItemsService,
				{ provide: FaqCategoriesService, useValue: mockCategoriesService },
			],
		}).compile();

		service = module.get<FaqItemsService>(FaqItemsService);
		categoriesService = module.get<FaqCategoriesService>(FaqCategoriesService);
		(service as any).faqItems = []; // Reset store
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(service).toBeDefined();
	});

	describe('create', () => {
		const validCategoryId = 'valid-cat-uuid';
		const createDto: CreateFaqItemDto = {
			question: 'My FAQ Question?',
			answer: 'This is the answer.',
			faqCategoryId: validCategoryId,
		};

		it('should create a FAQ item successfully', async () => {
			mockCategoriesService.checkCategoryExists.mockResolvedValue(true);
			const result = await service.create(createDto);
			expect(result.question).toEqual(createDto.question);
			expect(result.id).toEqual(mockUuid);
			expect(result.category?.id).toEqual(validCategoryId); // Assuming mapFaqItemToDto fetches and sets category
			expect((service as any).faqItems).toHaveLength(1);
			expect(mockCategoriesService.checkCategoryExists).toHaveBeenCalledWith(validCategoryId);
		});

		it('should throw BadRequestException if faqCategoryId does not exist', async () => {
			mockCategoriesService.checkCategoryExists.mockResolvedValue(false);
			await expect(service.create(createDto)).rejects.toThrow(BadRequestException);
		});
	});
	// Thêm tests cho findAll, findOne, update, remove
});
