import { PartialType } from '@nestjs/mapped-types';
import { CreateCollectionDto } from '@ecommerce-collections/dto/create-collection.dto';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsOptional, IsUUID } from 'class-validator';
import { DTO_API_PROPERTIES } from '@common/constants/products.constants';

const COLLECTION_PROPS = DTO_API_PROPERTIES.ECOMMERCE_COLLECTION?.UPDATE || {
	PRODUCT_IDS_EXAMPLE: ['new-product-uuid-3', 'new-product-uuid-4'],
	PRODUCT_IDS_DESC: 'Cập nhật mảng các ID sản phẩm. Gửi mảng rỗng để xóa tất cả sản phẩm khỏi bộ sưu tập.',
};


export class UpdateCollectionDto extends PartialType(CreateCollectionDto) {
	// PartialType sẽ làm các trường từ CreateCollectionDto thành optional.
	// Chúng ta có thể ghi đè hoặc thêm validation nếu cần.

	@ApiPropertyOptional({
		type: [String],
		format: 'uuid',
		example: COLLECTION_PROPS.PRODUCT_IDS_EXAMPLE,
		description: COLLECTION_PROPS.PRODUCT_IDS_DESC,
	})
	@IsArray()
	@IsUUID('4', { each: true, message: 'Mỗi productId trong danh sách phải là một UUID hợp lệ.' })
	@IsOptional()
	productIds?: string[]; // Cho phép cập nhật danh sách sản phẩm
}
