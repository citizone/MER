import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BlogCategoryDto } from '@blogs-categories/dto/blog-category.dto'; // Import DTO của Category
import { BlogTagDto } from '@blogs-tags/dto/blog-tag.dto'; // Import DTO của Tag
import { PostStatus } from '@blogs-posts/dto/create-post.dto';

// Giả sử bạn có UserDto để hiển thị thông tin tác giả
class PostAuthorDto {
	@ApiProperty()
	id: string;
	@ApiProperty()
	name: string; // Hoặc username, fullName tùy UserDto của bạn
}

export class PostDto {
	@ApiProperty()
	id: string;

	@ApiProperty()
	title: string;

	@ApiProperty()
	slug: string;

	@ApiProperty()
	content: string;

	@ApiPropertyOptional()
	excerpt?: string;

	@ApiPropertyOptional({ type: () => PostAuthorDto, description: 'Thông tin tác giả' })
	author?: PostAuthorDto; // Sẽ là UserDto rút gọn

	@ApiPropertyOptional({ type: () => BlogCategoryDto, description: 'Danh mục chính của bài viết' })
	category?: BlogCategoryDto;

	@ApiPropertyOptional({ type: [BlogTagDto], description: 'Danh sách các thẻ của bài viết' })
	tags?: BlogTagDto[];

	@ApiPropertyOptional()
	featuredImageUrl?: string;

	@ApiProperty({ enum: PostStatus })
	status: PostStatus;

	@ApiPropertyOptional()
	publishedAt?: Date;

	@ApiPropertyOptional({ type: 'object', additionalProperties: true })
	meta?: Record<string, any>;

	@ApiProperty()
	createdAt: Date;

	@ApiProperty()
	updatedAt: Date;

	constructor(partial: Partial<PostDto>) {
		Object.assign(this, partial);
	}
}
