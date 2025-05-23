import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
	IsString, IsNotEmpty, IsOptional, Length, IsUUID,
	IsInt, Min, Max, IsEmail, IsEnum,
} from 'class-validator';

// Enum cho trạng thái của đánh giá
export enum ReviewStatus {
	PENDING = 'pending',   // Chờ duyệt
	APPROVED = 'approved', // Đã duyệt
	REJECTED = 'rejected', // Bị từ chối
}

export class CreateReviewDto {
	@ApiProperty({
		example: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
		description: 'ID của sản phẩm được đánh giá (Product ID - UUID)',
	})
	@IsUUID('4', { message: 'productId phải là một UUID hợp lệ phiên bản 4.' })
	@IsNotEmpty({ message: 'productId không được để trống.' })
	productId: string;

	@ApiPropertyOptional({
		example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef',
		description: 'ID của người dùng viết đánh giá (User ID - UUID). Tùy chọn nếu cho phép đánh giá ẩn danh.',
	})
	@IsUUID('4', { message: 'userId phải là một UUID hợp lệ phiên bản 4.' })
	@IsOptional()
	userId?: string;

	@ApiPropertyOptional({ example: 'Nguyễn Văn A', description: 'Tên người đánh giá (nếu không có userId hoặc muốn hiển thị tên khác)' })
	@IsString()
	@IsOptional()
	@Length(2, 100)
	reviewerName?: string; // Bắt buộc nếu userId không được cung cấp và cho phép đánh giá ẩn danh

	@ApiPropertyOptional({ example: 'nguyenvana@example.com', description: 'Email người đánh giá (nếu không có userId)' })
	@IsEmail({}, { message: 'Email không hợp lệ.' })
	@IsOptional()
	reviewerEmail?: string; // Có thể bắt buộc nếu userId không có và cần xác thực

	@ApiProperty({ example: 5, description: 'Điểm đánh giá (từ 1 đến 5 sao)' })
	@IsInt({ message: 'Điểm đánh giá phải là số nguyên.' })
	@Min(1, { message: 'Điểm đánh giá phải ít nhất là 1.' })
	@Max(5, { message: 'Điểm đánh giá không được vượt quá 5.' })
	rating: number;

	@ApiPropertyOptional({ example: 'Sản phẩm tuyệt vời!', description: 'Tiêu đề của đánh giá' })
	@IsString()
	@IsOptional()
	@Length(5, 150)
	title?: string;

	@ApiProperty({ example: 'Tôi rất hài lòng với chất lượng sản phẩm này. Giao hàng nhanh.', description: 'Nội dung chi tiết của đánh giá' })
	@IsString()
	@IsNotEmpty({ message: 'Nội dung đánh giá không được để trống.'})
	@Length(10, 2000)
	comment: string;

	@ApiPropertyOptional({
		enum: ReviewStatus,
		example: ReviewStatus.PENDING,
		description: 'Trạng thái của đánh giá (mặc định là pending nếu cần duyệt)',
		default: ReviewStatus.PENDING,
	})
	@IsEnum(ReviewStatus, { message: `Trạng thái phải là một trong các giá trị: ${Object.values(ReviewStatus).join(', ')}` })
	@IsOptional()
	status?: ReviewStatus = ReviewStatus.PENDING;
}
