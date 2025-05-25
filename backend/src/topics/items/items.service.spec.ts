import { Test, TestingModule } from '@nestjs/testing';
import { TopicItemsService } from '@topics-topics/items.service';
import { TopicCategoriesService } from '@topics-topics-category/categories.service';
// import { UsersService } from '../../users/users.service';
import { CreateTopicItemDto } from '@topics-topics/dto/create-topic-item.dto';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import slugify from 'slugify';

jest.mock('uuid', () => ({ v4: jest.fn() }));
jest.mock('slugify');

const mockCategoriesService = {
	findOne: jest.fn(),
	checkCategoryExists: jest.fn(),
};
// const mockUsersService = { findOne: jest.fn() };

describe('TopicItemsService', () => {
	let service: TopicItemsService;
	let categoriesService: TopicCategoriesService;
	let mockUuid: string;

	beforeEach(async () => {
		mockUuid = 'mock-item-uuid';
		(uuidv4 as jest.Mock).mockReturnValue(mockUuid);
		(slugify as unknown as jest.Mock).mockImplementation((str: string) => str.toLowerCase().replace(/\s+/g, '-'));

		const module: TestingModule = await Test.createTestingModule({
			providers: [
				TopicItemsService,
				{ provide: TopicCategoriesService, useValue: mockCategoriesService },
				// { provide: UsersService, useValue: mockUsersService },
			],
		}).compile();

		service = module.get<TopicItemsService>(TopicItemsService);
		categoriesService = module.get<TopicCategoriesService>(TopicCategoriesService);
		(service as any).topicItems = []; // Reset store
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(service).toBeDefined();
	});

	describe('create', () => {
		const validCategoryId = 'valid-topic-cat-uuid';
		const createDto: CreateTopicItemDto = {
			title: 'My Topic Item',
			content: 'Item content.',
			topicCategoryId: validCategoryId,
		};

		it('should create a topic item successfully', async () => {
			mockCategoriesService.checkCategoryExists.mockResolvedValue(true);
			const result = await service.create(createDto);
			expect(result.title).toEqual(createDto.title);
			expect(result.id).toEqual(mockUuid);
			expect(result.category?.id).toEqual(validCategoryId);
		});

		it('should throw BadRequestException if topicCategoryId does not exist', async () => {
			mockCategoriesService.checkCategoryExists.mockResolvedValue(false);
			await expect(service.create(createDto)).rejects.toThrow(BadRequestException);
		});
	});
	// Thêm tests khác
});
