import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, Length, IsUUID, IsInt, Min } from 'class-validator';
import { DTO_API_PROPERTIES } from '@common/constants/dto-api-properties.constants'; // Giả sử bạn có file này

const TOPIC_CAT_PROPS = DTO_API_PROPERTIES.TOPIC_CATEGORY?.CREATE || {
	NAME_EXAMPLE: 'Phát triển Bản thân',
	NAME_DESC: 'Tên của danh mục chủ đề',
	SLUG_EXAMPLE: 'phat-trien-ban-than',
	SLUG_DESC: 'Slug duy nhất cho URL (nếu không cung cấp, có thể tự tạo từ tên)',
	DESCRIPTION_EXAMPLE: 'Các chủ đề liên quan đến kỹ năng mềm, quản lý thời gian, lãnh đạo.',
	DESCRIPTION_DESC: 'Mô tả chi tiết về danh mục chủ đề',
	IMAGE_URL_EXAMPLE: 'https://placehold.co/400x300/FF9800/FFFFFF?text=PhatTrienBanThan',
	IMAGE_URL_DESC: 'URL hình ảnh đại diện cho danh mục chủ đề',
	PARENT_ID_EXAMPLE: 'uuid-cua-danh-muc-cha-topic',
	PARENT_ID_DESC: 'ID của danh mục chủ đề cha (nếu đây là danh mục con)',
	SORT_ORDER_EXAMPLE: 1,
	SORT_ORDER_DESC: 'Thứ tự hiển thị của danh mục',
};

export class CreateTopicCategoryDto {
	@ApiProperty({ example: TOPIC_CAT_PROPS.NAME_EXAMPLE, description: TOPIC_CAT_PROPS.NAME_DESC })
	@IsString()
	@IsNotEmpty()
	@Length(3, 150)
	name: string;

	@ApiPropertyOptional({ example: TOPIC_CAT_PROPS.SLUG_EXAMPLE, description: TOPIC_CAT_PROPS.SLUG_DESC })
	@IsString()
	@IsOptional()
	@Length(3, 200)
	slug?: string;

	@ApiPropertyOptional({ example: TOPIC_CAT_PROPS.DESCRIPTION_EXAMPLE, description: TOPIC_CAT_PROPS.DESCRIPTION_DESC })
	@IsString()
	@IsOptional()
	description?: string;

	@ApiPropertyOptional({ example: TOPIC_CAT_PROPS.IMAGE_URL_EXAMPLE, description: TOPIC_CAT_PROPS.IMAGE_URL_DESC })
	@IsString() // @IsUrl() nếu muốn validate URL chặt chẽ
	@IsOptional()
	imageUrl?: string;

	@ApiPropertyOptional({ example: TOPIC_CAT_PROPS.PARENT_ID_EXAMPLE, description: TOPIC_CAT_PROPS.PARENT_ID_DESC })
	@IsUUID('4', { message: 'parentCategoryId phải là một UUID hợp lệ phiên bản 4.' })
	@IsOptional()
	parentCategoryId?: string | null; // null nếu là danh mục gốc

	@ApiPropertyOptional({ example: TOPIC_CAT_PROPS.SORT_ORDER_EXAMPLE, description: TOPIC_CAT_PROPS.SORT_ORDER_DESC, default: 0 })
	@IsInt()
	@Min(0)
	@IsOptional()
	sortOrder?: number = 0;
}
