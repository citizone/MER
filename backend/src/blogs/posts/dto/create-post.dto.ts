import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
	IsString, IsNotEmpty, IsOptional, Length, IsUUID, IsArray,
	ArrayNotEmpty, ArrayMinSize, IsEnum, IsDateString, IsObject,
} from 'class-validator';

// Giả sử bạn có một enum cho trạng thái bài viết
export enum PostStatus {
	DRAFT = 'draft',
	PUBLISHED = 'published',
	ARCHIVED = 'archived',
}

export class CreatePostDto {
	@ApiProperty({ example: 'Hướng dẫn NestJS Toàn Tập', description: 'Tiêu đề bài viết' })
	@IsString()
	@IsNotEmpty()
	@Length(5, 255)
	title: string;

	@ApiPropertyOptional({
		example: 'huong-dan-nestjs-toan-tap',
		description: 'Slug duy nhất cho URL (nếu không cung cấp, có thể tự tạo từ tiêu đề)',
	})
	@IsString()
	@IsOptional()
	@Length(5, 300)
	slug?: string;

	@ApiProperty({
		example: '<p>Nội dung chi tiết của bài viết...</p>',
		description: 'Nội dung chính của bài viết (HTML hoặc Markdown)',
	})
	@IsString()
	@IsNotEmpty()
	content: string;

	@ApiPropertyOptional({
		example: 'Bài viết này cung cấp một hướng dẫn toàn diện về NestJS...',
		description: 'Đoạn trích ngắn của bài viết',
	})
	@IsString()
	@IsOptional()
	@Length(10, 500)
	excerpt?: string;

	@ApiPropertyOptional({ example: 'uuid-cua-tac-gia', description: 'ID của tác giả (User ID)' })
	@IsUUID('4', { message: 'authorId phải là một UUID hợp lệ phiên bản 4.' })
	@IsOptional() // Hoặc IsNotEmpty() nếu bài viết luôn phải có tác giả
	authorId?: string; // Sẽ cần User module để validate

	@ApiPropertyOptional({
		example: 'uuid-cua-danh-muc-blog',
		description: 'ID của danh mục chính mà bài viết thuộc về',
	})
	@IsUUID('4', { message: 'categoryId phải là một UUID hợp lệ phiên bản 4.' })
	@IsOptional()
	categoryId?: string;

	@ApiPropertyOptional({
		type: [String],
		example: ['uuid-tag-nestjs', 'uuid-tag-tutorial'],
		description: 'Mảng các ID của thẻ (tags) gắn với bài viết',
	})
	@IsArray()
	@IsUUID('4', { each: true, message: 'Mỗi tagId phải là một UUID hợp lệ phiên bản 4.' })
	@IsOptional()
	@ArrayMinSize(0) // Cho phép mảng rỗng, hoặc ArrayMinSize(1) nếu muốn ít nhất 1 tag
	tagIds?: string[];

	@ApiPropertyOptional({
		example: 'https://placehold.co/1200x630/EAEAEA/333333?text=FeatureImage',
		description: 'URL hình ảnh đại diện (feature image) cho bài viết',
	})
	@IsString()
	// @IsUrl() // Có thể thêm validation URL
	@IsOptional()
	featuredImageUrl?: string;

	@ApiPropertyOptional({
		enum: PostStatus,
		example: PostStatus.DRAFT,
		description: 'Trạng thái của bài viết (draft, published, archived)',
		default: PostStatus.DRAFT,
	})
	@IsEnum(PostStatus, { message: `Trạng thái phải là một trong các giá trị: ${Object.values(PostStatus).join(', ')}` })
	@IsOptional()
	status?: PostStatus = PostStatus.DRAFT;

	@ApiPropertyOptional({
		example: '2025-05-22T10:00:00.000Z',
		description: 'Ngày dự kiến xuất bản (nếu muốn lên lịch)',
	})
	@IsDateString({}, { message: 'Ngày xuất bản phải là một chuỗi ngày giờ hợp lệ (ISO 8601).' })
	@IsOptional()
	publishedAt?: Date;

	@ApiPropertyOptional({
		type: 'object',
		example: { allow_comments: true, require_review: false },
		description: 'Các cài đặt meta cho bài viết (ví dụ: cho phép bình luận, yêu cầu duyệt)',
		additionalProperties: { type: 'boolean' },
	})

	@IsObject()
	@IsOptional()
	meta?: Record<string, any>;
}
