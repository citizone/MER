import { ApiProperty } from '@nestjs/swagger';
import { ReviewDto } from '@ecommerce-reviews/dto/review.dto';
import { PaginationMetaDto } from '@ecommerce-production/dto/paginated-product-response.dto'; // Tái sử dụng PaginationMetaDto

export class PaginatedReviewResponseDto {
	@ApiProperty({ type: [ReviewDto], description: 'Danh sách đánh giá trên trang hiện tại' })
	data: ReviewDto[];

	@ApiProperty({ type: PaginationMetaDto, description: 'Thông tin phân trang' })
	meta: PaginationMetaDto;
}
