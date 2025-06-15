import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
	IsString, IsNotEmpty, IsOptional, Length, IsUUID,
	IsEnum, IsDateString, IsObject, IsBoolean, IsInt, Min
} from 'class-validator';
import { DTO_API_PROPERTIES } from '@common/constants/products.constants';

// Giả sử bạn có một enum cho trạng thái của topic item
export enum TopicItemStatus {
	DRAFT = 'draft',
	PUBLISHED = 'published',
	ARCHIVED = 'archived',
}

const TI_PROPS = DTO_API_PROPERTIES.TOPIC_ITEM?.CREATE || {
	TITLE_EXAMPLE: '10 Cách Để Nâng Cao Kỹ Năng Giao Tiếp Hiệu Quả',
	TITLE_DESC: 'Tiêu đề của mục chủ đề/bài viết',
	SLUG_EXAMPLE: '10-cach-nang-cao-ky-nang-giao-tiep',
	SLUG_DESC: 'Slug duy nhất cho URL (tự tạo nếu không cung cấp)',
	CONTENT_EXAMPLE: '<p>Giao tiếp là một kỹ năng quan trọng...</p>',
	CONTENT_DESC: 'Nội dung chi tiết (HTML hoặc Markdown)',
	EXCERPT_EXAMPLE: 'Khám phá 10 phương pháp đã được chứng minh để cải thiện kỹ năng giao tiếp của bạn trong công việc và cuộc sống.',
	EXCERPT_DESC: 'Đoạn trích ngắn của nội dung',
	CATEGORY_ID_EXAMPLE: 'topic-cat-uuid-ky-nang-mem',
	CATEGORY_ID_DESC: 'ID của danh mục chủ đề mà mục này thuộc về',
	AUTHOR_ID_EXAMPLE: 'user-uuid-tac-gia',
	AUTHOR_ID_DESC: 'ID của tác giả (nếu có)',
	FEATURED_IMAGE_URL_EXAMPLE: 'https://placehold.co/1200x630/4DD0E1/FFFFFF?text=KyNangGiaoTiep',
	FEATURED_IMAGE_URL_DESC: 'URL hình ảnh đại diện',
	STATUS_EXAMPLE: TopicItemStatus.PUBLISHED,
	STATUS_DESC: 'Trạng thái của mục chủ đề',
	PUBLISHED_AT_EXAMPLE: '2025-05-25T10:00:00.000Z',
	PUBLISHED_AT_DESC: 'Ngày dự kiến xuất bản (nếu muốn lên lịch)',
	META_EXAMPLE: { keywords: 'giao tiếp, kỹ năng mềm', reading_time: '5 phút' },
	META_DESC: 'Dữ liệu meta bổ sung',
	IS_FEATURED_EXAMPLE: true,
	IS_FEATURED_DESC: 'Đánh dấu là mục nổi bật',
	SORT_ORDER_EXAMPLE: 1,
	SORT_ORDER_DESC: 'Thứ tự hiển thị trong danh mục',
};


export class CreateTopicItemDto {
	@ApiProperty({ example: TI_PROPS.TITLE_EXAMPLE, description: TI_PROPS.TITLE_DESC })
	@IsString()
	@IsNotEmpty()
	@Length(5, 255)
	title: string;

	@ApiPropertyOptional({ example: TI_PROPS.SLUG_EXAMPLE, description: TI_PROPS.SLUG_DESC })
	@IsString()
	@IsOptional()
	@Length(5, 300)
	slug?: string;

	@ApiProperty({ example: TI_PROPS.CONTENT_EXAMPLE, description: TI_PROPS.CONTENT_DESC })
	@IsString()
	@IsNotEmpty()
	content: string;

	@ApiPropertyOptional({ example: TI_PROPS.EXCERPT_EXAMPLE, description: TI_PROPS.EXCERPT_DESC })
	@IsString()
	@IsOptional()
	@Length(10, 500)
	excerpt?: string;

	@ApiProperty({ example: TI_PROPS.CATEGORY_ID_EXAMPLE, description: TI_PROPS.CATEGORY_ID_DESC })
	@IsUUID('4', { message: 'topicCategoryId phải là một UUID hợp lệ phiên bản 4.' })
	@IsNotEmpty({ message: 'topicCategoryId không được để trống.'})
	topicCategoryId: string;

	@ApiPropertyOptional({ example: TI_PROPS.AUTHOR_ID_EXAMPLE, description: TI_PROPS.AUTHOR_ID_DESC })
	@IsUUID('4', { message: 'authorId phải là một UUID hợp lệ phiên bản 4.' })
	@IsOptional()
	authorId?: string;

	@ApiPropertyOptional({ example: TI_PROPS.FEATURED_IMAGE_URL_EXAMPLE, description: TI_PROPS.FEATURED_IMAGE_URL_DESC })
	@IsString() // @IsUrl() nếu muốn validate URL
	@IsOptional()
	featuredImageUrl?: string;

	@ApiPropertyOptional({
		enum: TopicItemStatus,
		example: TI_PROPS.STATUS_EXAMPLE,
		description: TI_PROPS.STATUS_DESC,
		default: TopicItemStatus.DRAFT,
	})
	@IsEnum(TopicItemStatus, { message: `Trạng thái phải là một trong các giá trị: ${Object.values(TopicItemStatus).join(', ')}` })
	@IsOptional()
	status?: TopicItemStatus = TopicItemStatus.DRAFT;

	@ApiPropertyOptional({ example: TI_PROPS.PUBLISHED_AT_EXAMPLE, description: TI_PROPS.PUBLISHED_AT_DESC })
	@IsDateString({}, { message: 'Ngày xuất bản phải là một chuỗi ngày giờ hợp lệ (ISO 8601).'})
	@IsOptional()
	publishedAt?: Date;

	@ApiPropertyOptional({
		type: 'object',
		description: TI_PROPS.META_DESC,
		example: TI_PROPS.META_EXAMPLE,
		properties: { // Ví dụ nếu bạn biết trước một số key
			keywords: { type: 'string', example: 'giao tiếp, kỹ năng mềm' },
			reading_time: { type: 'string', example: '5 phút' },
			// Thêm các properties khác nếu cần
		},
		additionalProperties: true, // Cho phép các key khác không được định nghĩa ở đây
	})
	@IsObject()
	@IsOptional()
	meta?: Record<string, any>;

	@ApiPropertyOptional({ example: TI_PROPS.IS_FEATURED_EXAMPLE, description: TI_PROPS.IS_FEATURED_DESC, default: false })
	@IsBoolean()
	@IsOptional()
	isFeatured?: boolean = false;

	@ApiPropertyOptional({ example: TI_PROPS.SORT_ORDER_EXAMPLE, description: TI_PROPS.SORT_ORDER_DESC, default: 0 })
	@IsInt()
	@Min(0)
	@IsOptional()
	sortOrder?: number = 0;
}
