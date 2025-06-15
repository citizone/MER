import { Test, TestingModule } from '@nestjs/testing';
import { ReviewsController } from '@ecommerce-reviews/reviews.controller';
import { ReviewsService } from '@ecommerce-reviews/reviews.service';
import { CreateReviewDto, ReviewStatus } from '@ecommerce-reviews/dto/create-review.dto';

const mockReviewsService = {
	create: jest.fn(),
	findAll: jest.fn(),
	findOne: jest.fn(),
	update: jest.fn(),
	remove: jest.fn(),
};

describe('ReviewsController', () => {
	let controller: ReviewsController;

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			controllers: [ReviewsController],
			providers: [{ provide: ReviewsService, useValue: mockReviewsService }],
		}).compile();

		controller = module.get<ReviewsController>(ReviewsController);
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(controller).toBeDefined();
	});

	describe('create', () => {
		it('should call service.create with dto', async () => {
			const dto: CreateReviewDto = { productId: 'prod-id', rating: 5, comment: 'Awesome!' };
			// Mock product và reviewer info nếu ReviewDto của bạn cần
			const mockProductInfo = { id: 'prod-id', name: 'Sample Product' };
			const mockReviewerInfo = { name: 'Anonymous' };

			const mockResult = {
				id: '1', ...dto, product: mockProductInfo, reviewer: mockReviewerInfo,
				status: ReviewStatus.PENDING, createdAt: new Date(), updatedAt: new Date(),
			};
			mockReviewsService.create.mockResolvedValue(mockResult);
			await controller.create(dto);
			expect(mockReviewsService.create).toHaveBeenCalledWith(dto);
		});
	});
	// Thêm tests khác
});
