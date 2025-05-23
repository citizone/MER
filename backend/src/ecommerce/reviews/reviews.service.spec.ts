import { Test, TestingModule } from '@nestjs/testing';
import { ReviewsService } from '@ecommerce-reviews/reviews.service';
import { ProductsService } from '@ecommerce-production/production.service';
// import { UsersService } from '../../users/users.service';
import { CreateReviewDto } from '@ecommerce-reviews/dto/create-review.dto';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';

jest.mock('uuid', () => ({ v4: jest.fn() }));

const mockProductsService = {
	findOne: jest.fn(),
};
// const mockUsersService = { findOne: jest.fn() };

describe('ReviewsService', () => {
	let service: ReviewsService;
	let productsService: ProductsService;
	let mockUuid: string;

	beforeEach(async () => {
		mockUuid = 'mock-review-uuid';
		(uuidv4 as jest.Mock).mockReturnValue(mockUuid);

		const module: TestingModule = await Test.createTestingModule({
			providers: [
				ReviewsService,
				{ provide: ProductsService, useValue: mockProductsService },
				// { provide: UsersService, useValue: mockUsersService },
			],
		}).compile();

		service = module.get<ReviewsService>(ReviewsService);
		productsService = module.get<ProductsService>(ProductsService);
		(service as any).reviews = []; // Reset store
		jest.clearAllMocks();
	});

	it('should be defined', () => {
		expect(service).toBeDefined();
	});

	describe('create', () => {
		const productId = 'valid-product-uuid';
		const createDto: CreateReviewDto = {
			productId,
			reviewerName: 'Test User',
			reviewerEmail: 'test@example.com',
			rating: 5,
			comment: 'Great product!',
		};
		const mockProduct = { id: productId, name: 'Test Product' };

		it('should create a review successfully', async () => {
			mockProductsService.findOne.mockResolvedValue(mockProduct); // Product exists
			const result = await service.create(createDto);
			expect(result.product.id).toEqual(productId);
			expect(result.rating).toEqual(createDto.rating);
			expect(result.id).toEqual(mockUuid);
			expect((service as any).reviews).toHaveLength(1);
		});

		it('should throw BadRequestException if productId does not exist', async () => {
			mockProductsService.findOne.mockRejectedValue(new NotFoundException()); // Product not found
			await expect(service.create(createDto)).rejects.toThrow(BadRequestException);
		});

		// Thêm test cho trường hợp userId (nếu có UsersService)
		// Thêm test cho trường hợp user đã review (nếu có logic đó)
	});

	// Thêm tests cho findAll, findOne, update, remove, getAverageRatingForProduct...
});
