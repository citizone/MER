import { Test, TestingModule } from '@nestjs/testing';
import { PostsController } from '@blogs-posts/posts.controller';
import { PostsService } from '@blogs-posts/posts.service';
import { CreatePostDto } from '@blogs-posts/dto/create-post.dto';

const mockPostsService = {
	create: jest.fn(),
	findAll: jest.fn(),
	findOne: jest.fn(),
	update: jest.fn(),
	remove: jest.fn(),
};

describe('PostsController', () => {
	let controller: PostsController;

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			controllers: [PostsController],
			providers: [{ provide: PostsService, useValue: mockPostsService }],
		}).compile();

		controller = module.get<PostsController>(PostsController);
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(controller).toBeDefined();
	});

	describe('create', () => {
		it('should call service.create with dto', async () => {
			const dto: CreatePostDto = { title: 'New Post', content: 'Post content' };
			const mockResult = {
				id: '1',
				slug: 'new-post', ...dto,
				createdAt: new Date(),
				updatedAt: new Date(),
				status: 'draft',
			};
			mockPostsService.create.mockResolvedValue(mockResult);
			await controller.create(dto);
			expect(mockPostsService.create).toHaveBeenCalledWith(dto);
		});
	});
	// Thêm các test khác
});
