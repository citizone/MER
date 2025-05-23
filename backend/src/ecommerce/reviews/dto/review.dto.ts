import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ReviewStatus } from '@ecommerce-reviews/dto/create-review.dto';
// Giả sử bạn có ProductInfoDto và UserInfoDto để hiển thị thông tin liên quan
// Nếu không, bạn có thể chỉ hiển thị ID

export class ReviewedProductInfoDto {
	@ApiProperty()
	id: string;
	@ApiProperty()
	name: string;
	// @ApiPropertyOptional()
	// slug?: string; // Tùy chọn
	// @ApiPropertyOptional()
	// imageUrl?: string; // Tùy chọn
}

export class ReviewerInfoDto {
	@ApiPropertyOptional()
	id?: string; // Có thể không có nếu là đánh giá ẩn danh
	@ApiProperty()
	name: string; // Tên người đánh giá
}


export class ReviewDto {
	@ApiProperty({ description: 'ID duy nhất của đánh giá', example: 'e1d2c3b4-a5f6-7890-1234-567890abcdef' })
	id: string;

	@ApiProperty({ type: () => ReviewedProductInfoDto, description: 'Thông tin sản phẩm được đánh giá' })
	product: ReviewedProductInfoDto; // Hoặc chỉ productId nếu không muốn populate

	@ApiPropertyOptional({ type: () => ReviewerInfoDto, description: 'Thông tin người đánh giá' })
	reviewer?: ReviewerInfoDto; // Hoặc chỉ userId/reviewerName

	@ApiProperty()
	rating: number;

	@ApiPropertyOptional()
	title?: string;

	@ApiProperty()
	comment: string;

	@ApiProperty({ enum: ReviewStatus, description: 'Trạng thái của đánh giá' })
	status: ReviewStatus;

	@ApiProperty({ description: 'Ngày giờ đánh giá được tạo' })
	createdAt: Date;

	@ApiProperty({ description: 'Ngày giờ đánh giá được cập nhật lần cuối' })
	updatedAt: Date;

	constructor(partial: Partial<ReviewDto>) {
		Object.assign(this, partial);
	}
}
