import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsNotEmpty, IsOptional, IsString, IsUrl, IsUUID, Length, Matches } from 'class-validator';
import { DTO_API_PROPERTIES } from '@common/constants/products.constants'; // Giả sử bạn có file này

const COLLECTION_PROPS = DTO_API_PROPERTIES.ECOMMERCE_COLLECTION?.CREATE || {
	NAME_EXAMPLE: 'Bộ Sưu Tập Mùa Hè 2025',
	NAME_DESC: 'Tên của bộ sưu tập',
	SLUG_EXAMPLE: 'bo-suu-tap-mua-he-2025',
	SLUG_DESC: 'Slug duy nhất cho URL (nếu không cung cấp, có thể tự tạo từ tên)',
	DESCRIPTION_EXAMPLE: 'Những sản phẩm hot nhất cho mùa hè năng động.',
	DESCRIPTION_DESC: 'Mô tả chi tiết về bộ sưu tập',
	IMAGE_URL_EXAMPLE: 'https://example.com/collections/summer-2025.jpg',
	IMAGE_URL_DESC: 'URL đến hình ảnh đại diện cho bộ sưu tập',
	IS_ACTIVE_EXAMPLE: true,
	IS_ACTIVE_DESC: 'Trạng thái hiển thị/hoạt động của bộ sưu tập',
	PRODUCT_IDS_EXAMPLE: ['product-uuid-1', 'product-uuid-2'],
	PRODUCT_IDS_DESC: 'Mảng các ID sản phẩm (UUIDs) thuộc bộ sưu tập này.',
};

export class CreateCollectionDto {
	@ApiProperty({ example: COLLECTION_PROPS.NAME_EXAMPLE, description: COLLECTION_PROPS.NAME_DESC })
	@IsString()
	@IsNotEmpty()
	@Length(3, 150)
	name: string;

	@ApiPropertyOptional({ example: COLLECTION_PROPS.SLUG_EXAMPLE, description: COLLECTION_PROPS.SLUG_DESC })
	@IsString()
	@IsOptional()
	@Length(3, 200)
	@Matches(/^[a-z0-9-]+(?:-[a-z0-9]+)*$/, {
		message: 'Slug chỉ được chứa chữ thường, số và dấu gạch nối (-), không bắt đầu hoặc kết thúc bằng dấu gạch nối.',
	})
	slug?: string;

	@ApiPropertyOptional({
		example: COLLECTION_PROPS.DESCRIPTION_EXAMPLE,
		description: COLLECTION_PROPS.DESCRIPTION_DESC,
	})
	@IsString()
	@IsOptional()
	description?: string;

	@ApiPropertyOptional({ example: COLLECTION_PROPS.IMAGE_URL_EXAMPLE, description: COLLECTION_PROPS.IMAGE_URL_DESC })
	@IsUrl({}, { message: 'Image URL phải là một địa chỉ web hợp lệ.' })
	@IsOptional()
	imageUrl?: string;

	@ApiPropertyOptional({
		type: [String],
		format: 'uuid',
		example: COLLECTION_PROPS.PRODUCT_IDS_EXAMPLE,
		description: COLLECTION_PROPS.PRODUCT_IDS_DESC,
	})
	@IsArray()
	@IsUUID('4', { each: true, message: 'Mỗi productId trong danh sách phải là một UUID hợp lệ.' })
	@IsOptional()
	productIds?: string[] = []; // Mảng các Product IDs

	@ApiPropertyOptional({
		example: COLLECTION_PROPS.IS_ACTIVE_EXAMPLE,
		description: COLLECTION_PROPS.IS_ACTIVE_DESC,
		default: true,
	})
	@IsBoolean()
	@IsOptional()
	isActive?: boolean = true;
}
