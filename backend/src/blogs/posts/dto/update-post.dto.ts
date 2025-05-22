import { PartialType } from '@nestjs/mapped-types';
import { CreatePostDto } from '@blogs-posts/dto/create-post.dto';
import { IsOptional, IsUUID, IsArray, IsEnum } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PostStatus } from '@blogs-posts/dto/create-post.dto';


export class UpdatePostDto extends PartialType(CreatePostDto) {
	// Có thể bạn muốn validate một số trường cụ thể khi update
	// Ví dụ: nếu slug được update, nó vẫn phải là string và optional

	@ApiPropertyOptional({
		example: 'uuid-cua-danh-muc-blog-moi',
		description: 'ID của danh mục chính mới. Gửi null để gỡ danh mục.',
	})
	@IsUUID('4', { message: 'categoryId phải là một UUID hợp lệ phiên bản 4.' })
	@IsOptional()
	@ApiPropertyOptional({
		example: 'uuid-cua-danh-muc-blog-moi',
		description: 'ID của danh mục chính mới. Gửi null để gỡ danh mục.',
		nullable: true, // Allow nullable in the OpenAPI spec
	})
	@IsUUID('4', { message: 'categoryId phải là một UUID hợp lệ phiên bản 4.' })
	@IsOptional()
	categoryId?: string; // Remove null to align with the base type

	@ApiPropertyOptional({
		type: [String],
		example: ['uuid-tag-updated', 'uuid-tag-another'],
		description: 'Mảng các ID của thẻ (tags) mới. Gửi mảng rỗng để xóa hết tags.',
	})
	@IsArray()
	@IsUUID('4', { each: true, message: 'Mỗi tagId phải là một UUID hợp lệ phiên bản 4.' })
	@IsOptional()
	tagIds?: string[];

	// Status có thể được cập nhật riêng hoặc thông qua một endpoint khác (publish/unpublish)
	@ApiPropertyOptional({
		enum: PostStatus,
		example: PostStatus.PUBLISHED,
		description: 'Cập nhật trạng thái của bài viết',
	})
	@IsEnum(PostStatus, { message: `Trạng thái phải là một trong các giá trị: ${Object.values(PostStatus).join(', ')}` })
	@IsOptional()
	status?: PostStatus;
}
