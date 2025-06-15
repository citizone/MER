import { forwardRef, Inject, Injectable, Logger } from '@nestjs/common';
import { ReviewsService } from '@ecommerce-reviews/reviews.service';
import { defaultReviewsData } from '@ecommerce-reviews/data/default-reviews.data';
import { ProductsService } from '@ecommerce-production/production.service';
// import { UsersService } from '../../../users/users.service';
import { CreateReviewDto } from '@ecommerce-reviews/dto/create-review.dto';

@Injectable()
export class ReviewsSeederService {
	private readonly logger = new Logger(ReviewsSeederService.name);

	constructor(
		private readonly reviewsService: ReviewsService,
		@Inject(forwardRef(() => ProductsService))
		private readonly productsService: ProductsService,
		// @Inject(forwardRef(() => UsersService))
		// private readonly usersService: UsersService,
	) {
	}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding đánh giá sản phẩm...');
		if (!this.productsService) {
			this.logger.error('ProductsService not injected. Skipping reviews seed.');
			return;
		}

		for (const reviewSeed of defaultReviewsData) {
			try {
				let actualProductId: string | undefined = undefined;
				if (reviewSeed.productSku) {
					try {
						const product = await this.productsService.findOneBySku(reviewSeed.productSku);
						if (product) actualProductId = product.id;
						else this.logger.warn(`Không tìm thấy sản phẩm với SKU "${reviewSeed.productSku}" cho đánh giá.`);
					} catch (e) {
						this.logger.warn(`Lỗi tìm sản phẩm SKU "${reviewSeed.productSku}": ${e.message}`);
					}
				}

				if (!actualProductId) {
					this.logger.error(`Không thể tạo đánh giá cho SKU "${reviewSeed.productSku}" do không tìm thấy sản phẩm.`);
					continue;
				}

				// (Nâng cao) Kiểm tra userId nếu có UsersService
				// let actualUserId = reviewSeed.userId;
				// if (reviewSeed.userId) {
				// try {
				// const user = await this.usersService.findOne(reviewSeed.userId); // Giả sử findOne bằng ID
				// if (!user) {
				// this.logger.warn(`Không tìm thấy user với ID "${reviewSeed.userId}". Đánh giá sẽ không có userId.`);
				// actualUserId = undefined;
				// }
				// } catch(e) { actualUserId = undefined; }
				// }


				// (Tùy chọn) Kiểm tra xem đã có đánh giá tương tự chưa (ví dụ: cùng user, cùng product)
				// if (actualUserId) {
				// const existing = (await this.reviewsService.findAll(1,1,actualProductId, actualUserId)).data;
				// if (existing.length > 0) {
				// this.logger.log(`Đánh giá cho sản phẩm ID "${actualProductId}" bởi user ID "${actualUserId}" đã tồn tại. Bỏ qua.`);
				// continue;
				// }
				// }


				const reviewToCreate: CreateReviewDto = {
					productId: actualProductId,
					userId: reviewSeed.userId,
					reviewerName: reviewSeed.reviewerName,
					reviewerEmail: reviewSeed.reviewerEmail,
					rating: reviewSeed.rating,
					title: reviewSeed.title,
					comment: reviewSeed.comment,
					status: reviewSeed.status,
				};

				await this.reviewsService.create(reviewToCreate);
				this.logger.log(`Đã seed thành công đánh giá cho sản phẩm SKU "${reviewSeed.productSku}" bởi "${reviewSeed.reviewerName || reviewSeed.userId}".`);

			} catch (error) {
				this.logger.error(`Lỗi khi seeding đánh giá cho sản phẩm SKU "${reviewSeed.productSku}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Quá trình seeding đánh giá sản phẩm đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả đánh giá sản phẩm...');
		const result = await this.reviewsService.findAll(1, 10000);
		for (const review of result.data) {
			try {
				await this.reviewsService.remove(review.id);
				this.logger.log(`Đã xóa đánh giá ID "${review.id}".`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa đánh giá ID "${review.id}": ${error.message}`);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả đánh giá sản phẩm.');
	}
}
