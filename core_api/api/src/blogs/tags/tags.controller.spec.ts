import { Test, TestingModule } from '@nestjs/testing';
import { BlogTagsController } from '@blogs-tags/tags.controller';
import { BlogTagsService } from '@blogs-tags/tags.service';
import { CreateBlogTagDto } from '@blogs-tags/dto/create-blog-tag.dto';

const mockTagsService = {
	create: jest.fn(),
	findAll: jest.fn(),
	findOne: jest.fn(),
	update: jest.fn(),
	remove: jest.fn(),
};

describe('BlogTagsController', () => {
	let controller: BlogTagsController;

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			controllers: [BlogTagsController],
			providers: [{ provide: BlogTagsService, useValue: mockTagsService }],
		}).compile();

		controller = module.get<BlogTagsController>(BlogTagsController);
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(controller).toBeDefined();
	});

	describe('create', () => {
		it('should call service.create with dto', async () => {
			const dto: CreateBlogTagDto = { name: 'New Tag' };
			const mockResult = { id: '1', slug: 'new-tag', ...dto, createdAt: new Date(), updatedAt: new Date() };
			mockTagsService.create.mockResolvedValue(mockResult);
			await controller.create(dto);
			expect(mockTagsService.create).toHaveBeenCalledWith(dto);
		});
	});
	// Thêm các test khác cho findAll, findOne, update, remove...
});
