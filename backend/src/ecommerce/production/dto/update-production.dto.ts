import { ApiPropertyOptional } from '@nestjs/swagger';
import {
	IsString,
	IsOptional,
	IsNumber,
	Min,
	IsArray,
	ValidateNested,
	IsInt,
	Length,
	IsBoolean,
	IsObject, IsUUID,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ProductImageDto } from '@ecommerce-production/dto/create-production.dto'; // Giả sử ProductImageDto được export từ create-product.dto.ts


export class UpdateProductDto {
	@ApiPropertyOptional({ example: 'Áo Thun Cotton Mới', description: 'Tên sản phẩm mới' })
	@IsString()
	@IsOptional()
	@Length(3, 255)
	name?: string;

	@ApiPropertyOptional({ example: 'Mô tả cập nhật cho sản phẩm...', description: 'Mô tả sản phẩm mới' })
	@IsString()
	@IsOptional()
	description?: string;

	@ApiPropertyOptional({ example: 350000, description: 'Giá sản phẩm mới (đơn vị VNĐ)' })
	@IsNumber()
	@Min(0)
	@IsOptional()
	price?: number;

	@ApiPropertyOptional({ example: 'ATCC-001-BLU-L', description: 'Mã SKU mới (cẩn thận khi cập nhật)' })
	@IsString()
	@IsOptional()
	@Length(3, 50)
	sku?: string;

	@ApiPropertyOptional({
		example: 'e0b8e0a0-1b1e-4b1e-8b0a-0e1b1e0a0b1e',
		description: 'ID danh mục mới (UUID). Gửi null để gỡ sản phẩm khỏi danh mục.',
	})
	@IsUUID('4', { message: 'categoryId phải là một UUID hợp lệ phiên bản 4.' })
	@IsOptional()
	categoryId?: string | null; // Cho phép null để gỡ sản phẩm khỏi category

	@ApiPropertyOptional({ example: 120, description: 'Số lượng tồn kho mới' })
	@IsInt()
	@Min(0)
	@IsOptional()
	stockQuantity?: number;

	@ApiPropertyOptional({
		type: [String],
		example: ['áo thun', 'cao cấp', 'phiên bản giới hạn'],
		description: 'Các thẻ (tags) mới cho sản phẩm',
	})

	@IsArray()
	@IsString({ each: true })
	@IsOptional()
	tags?: string[];

	@ApiPropertyOptional({
		type: [String],
		format: 'uuid',
		example: ['new-label-uuid-1', 'new-label-uuid-2'],
		description: 'Cập nhật mảng các ID của nhãn (Label IDs). Gửi mảng rỗng để xóa tất cả các nhãn đã liên kết.',
	})
	@IsArray()
	@IsUUID('4', { each: true, message: 'Mỗi labelId phải là một UUID hợp lệ phiên bản 4.' })
	@IsOptional()
	labelIds?: string[]; // <--- THÊM/GHI ĐÈ LABEL IDS

	@IsObject()
	@IsOptional()
	attributes?: Record<string, any | null>; // <--- THÊM TRƯỜNG ATTRIBUTES (cho phép null để xóa)

	@ApiPropertyOptional({ type: [ProductImageDto], description: 'Danh sách hình ảnh sản phẩm mới hoặc cập nhật' })
	@IsArray()
	@ValidateNested({ each: true })
	@Type(() => ProductImageDto)
	@IsOptional()
	images?: ProductImageDto[];

	@ApiPropertyOptional({ example: 0.6, description: 'Cân nặng mới của sản phẩm (kg)' })
	@IsNumber()
	@Min(0)
	@IsOptional()
	weight?: number;

	@ApiPropertyOptional({
		example: { length: 22, width: 17, height: 6 },
		description: 'Kích thước mới của sản phẩm (cm)',
	})
	@IsObject()
	@IsOptional()
	dimensions?: {
		length?: number;
		width?: number;
		height?: number;
	};

	@ApiPropertyOptional({
		example: false,
		description: 'Trạng thái hiển thị sản phẩm mới (true: hiển thị, false: ẩn)',
	})
	@IsBoolean()
	@IsOptional()
	isActive?: boolean;
}
