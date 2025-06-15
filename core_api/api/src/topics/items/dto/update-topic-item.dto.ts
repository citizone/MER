import { PartialType } from '@nestjs/mapped-types';
import { CreateTopicItemDto } from '@topics-topics/dto/create-topic-item.dto';
import { IsOptional, IsUUID, IsEnum } from 'class-validator';
import { ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { TopicItemStatus } from '@topics-topics/dto/create-topic-item.dto';

// Create a base DTO that is a partial of CreateTopicItemDto but omits 'topicCategoryId'
// This allows us to redefine 'topicCategoryId' with a different type in UpdateTopicItemDto.
class BaseUpdateTopicItemDto extends PartialType(
	OmitType(CreateTopicItemDto, ['topicCategoryId'] as const),
) {}

export class UpdateTopicItemDto extends BaseUpdateTopicItemDto {
	@ApiPropertyOptional({
		description: 'Cập nhật ID danh mục chủ đề. Gửi null để gỡ bỏ liên kết danh mục.',
		type: String, // Explicitly tell Swagger it can be string or null
		nullable: true, // Swagger specific property to indicate null is allowed
		example: 'uuid-cua-danh-muc-moi hoặc null'
	})
	@IsUUID('4', { message: 'topicCategoryId phải là một UUID hợp lệ nếu được cung cấp.' })
	@IsOptional() // Allows the property to be undefined (not sent)
	topicCategoryId?: string | null; // Allows explicitly sending null

	@ApiPropertyOptional({
		enum: TopicItemStatus,
		description: 'Cập nhật trạng thái'
	})
	@IsEnum(TopicItemStatus)
	@IsOptional()
	status?: TopicItemStatus;

	// Other properties from CreateTopicItemDto (like title, content, slug, etc.)
	// are already made optional by `BaseUpdateTopicItemDto` extending `PartialType(OmitType(...))`.
	// You only need to re-declare them here if you want to change their validation rules
	// or Swagger documentation specifically for the update operation.
}
