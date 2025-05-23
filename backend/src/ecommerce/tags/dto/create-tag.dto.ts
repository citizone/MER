import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, Length } from 'class-validator';
import { DTO_API_PROPERTIES } from '@common/constants/products.constants'; // Giả sử bạn đã có file này

const TAG_PROPS = DTO_API_PROPERTIES.ECOMMERCE_TAG?.CREATE || {
	NAME_EXAMPLE: 'Hàng Mới Về',
	NAME_DESC: 'Tên của thẻ (tag)',
	SLUG_EXAMPLE: 'hang-moi-ve',
	SLUG_DESC: 'Slug duy nhất cho URL (nếu không cung cấp, có thể tự tạo từ tên)',
	DESCRIPTION_EXAMPLE: 'Các sản phẩm mới được cập nhật.',
	DESCRIPTION_DESC: 'Mô tả ngắn về thẻ',
};

export class CreateTagDto {
	@ApiProperty({ example: TAG_PROPS.NAME_EXAMPLE, description: TAG_PROPS.NAME_DESC })
	@IsString()
	@IsNotEmpty()
	@Length(2, 50)
	name: string;

	@ApiPropertyOptional({ example: TAG_PROPS.SLUG_EXAMPLE, description: TAG_PROPS.SLUG_DESC })
	@IsString()
	@IsOptional()
	@Length(2, 75)
	slug?: string;

	@ApiPropertyOptional({ example: TAG_PROPS.DESCRIPTION_EXAMPLE, description: TAG_PROPS.DESCRIPTION_DESC })
	@IsString()
	@IsOptional()
	description?: string;
}
