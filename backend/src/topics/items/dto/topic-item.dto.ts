import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TopicCategoryDto } from '@topics-topics-category/dto/topic-category.dto';
import { TopicItemStatus } from '@topics-topics/dto/create-topic-item.dto';

// Giả sử bạn có UserDto cơ bản
class TopicAuthorDto {
	@ApiProperty() id: string;
	@ApiProperty() name: string;
}

export class TopicItemDto {
	@ApiProperty() id: string;
	@ApiProperty() title: string;
	@ApiProperty() slug: string;
	@ApiProperty() content: string;
	@ApiPropertyOptional() excerpt?: string;
	@ApiPropertyOptional({ type: () => TopicCategoryDto }) category?: TopicCategoryDto;
	@ApiPropertyOptional({ type: () => TopicAuthorDto }) author?: TopicAuthorDto;
	@ApiPropertyOptional() featuredImageUrl?: string;
	@ApiProperty({ enum: TopicItemStatus }) status: TopicItemStatus;
	@ApiPropertyOptional() publishedAt?: Date;
	@ApiPropertyOptional({
		type: 'object',
		description: 'Dữ liệu meta tùy chỉnh',
		// Thêm 'additionalProperties' cho các trường Record<string, any>
		// hoặc cho các object có key động.
		additionalProperties: true, // Cho phép object này có bất kỳ thuộc tính nào
		// Hoặc nếu bạn biết trước một số key có thể có:
		// properties: {
		//    someKnownKey: { type: 'string' },
		//    anotherKnownKey: { type: 'number' }
		// },
		// additionalProperties: true, // Vẫn cho phép các key khác
	})
	@ApiPropertyOptional() isFeatured?: boolean;
	@ApiPropertyOptional() sortOrder?: number;
	@ApiProperty() createdAt: Date;
	@ApiProperty() updatedAt: Date;

	constructor(partial: Partial<TopicItemDto>) {
		Object.assign(this, partial);
	}
}
