import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { ReviewStatus } from '@ecommerce-reviews/dto/create-review.dto'; // Import enum từ create DTO

// Admin hoặc người dùng có thể chỉ cập nhật một số trường nhất định
export class UpdateReviewDto {
	@ApiPropertyOptional({ example: 4, description: 'Cập nhật điểm đánh giá (từ 1 đến 5 sao)' })
	@IsInt({ message: 'Điểm đánh giá phải là số nguyên.' })
	@Min(1, { message: 'Điểm đánh giá phải ít nhất là 1.' })
	@Max(5, { message: 'Điểm đánh giá không được vượt quá 5.' })
	@IsOptional()
	rating?: number;

	@ApiPropertyOptional({ example: 'Sản phẩm tốt, đáng tiền!', description: 'Cập nhật tiêu đề của đánh giá' })
	@IsString()
	@IsOptional()
	@Length(5, 150)
	title?: string;

	@ApiPropertyOptional({
		example: 'Sau một thời gian sử dụng, tôi thấy sản phẩm vẫn hoạt động tốt.',
		description: 'Cập nhật nội dung chi tiết của đánh giá',
	})
	@IsString()
	@IsOptional()
	@Length(10, 2000)
	comment?: string;

	@ApiPropertyOptional({
		enum: ReviewStatus,
		example: ReviewStatus.APPROVED,
		description: 'Cập nhật trạng thái của đánh giá (thường do Admin thực hiện)',
	})
	@IsEnum(ReviewStatus, { message: `Trạng thái phải là một trong các giá trị: ${Object.values(ReviewStatus).join(', ')}` })
	@IsOptional()
	status?: ReviewStatus;

	// Các trường như productId, userId, reviewerName, reviewerEmail thường không được phép thay đổi sau khi tạo.
}
