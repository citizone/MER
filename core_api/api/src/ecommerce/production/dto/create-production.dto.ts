import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
	IsString,
	IsNotEmpty,
	IsNumber,
	Min,
	IsOptional,
	IsArray,
	// ArrayMinSize, // ArrayMinSize is not used in the current DTO, can be removed if not needed elsewhere
	ValidateNested,
	IsInt,
	Length,
	IsBoolean,
	IsObject,
	IsUUID, // Import IsUUID
} from 'class-validator';
import { Type } from 'class-transformer';

// Giữ nguyên ProductImageDto nếu không có yêu cầu thay đổi
export class ProductImageDto {
	@ApiProperty({ example: 'https://example.com/image1.jpg', description: 'URL của hình ảnh sản phẩm' })
	@IsString()
	@IsNotEmpty()
	url: string;

	@ApiPropertyOptional({ example: 'Ảnh chính sản phẩm', description: 'Mô tả cho hình ảnh (alt text)' })
	@IsString()
	@IsOptional()
	altText?: string;
}

export class CreateProductDto {
	@ApiProperty({ example: 'Áo Thun Cotton Cao Cấp', description: 'Tên sản phẩm' })
	@IsString()
	@IsNotEmpty()
	@Length(3, 255)
	name: string;

	@ApiPropertyOptional({ example: 'Mô tả chi tiết về chiếc áo thun...', description: 'Mô tả sản phẩm' })
	@IsString()
	@IsOptional()
	description?: string;

	@ApiProperty({ example: 299000, description: 'Giá sản phẩm (đơn vị VNĐ)' })
	@IsNumber()
	@Min(0)
	price: number;

	@ApiProperty({ example: 'ATCC-001-BLK-M', description: 'Mã SKU (Stock Keeping Unit) duy nhất của sản phẩm' })
	@IsString()
	@IsNotEmpty()
	@Length(3, 50)
	sku: string;

	@ApiPropertyOptional({
		example: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
		description: 'ID của danh mục sản phẩm (UUID)',
	})
	@IsUUID('4', { message: 'categoryId phải là một UUID hợp lệ phiên bản 4.' })
	@IsOptional() // Để sản phẩm có thể không thuộc danh mục nào khi tạo
	categoryId?: string;

	@ApiPropertyOptional({ example: 100, description: 'Số lượng tồn kho', default: 0 })
	@IsInt()
	@Min(0)
	@IsOptional()
	stockQuantity?: number = 0;

	@ApiPropertyOptional({
		type: [String],
		example: ['áo thun', 'cotton', 'mùa hè'],
		description: 'Các thẻ (tags) liên quan đến sản phẩm',
	})

	@IsArray()
	@IsString({ each: true })
	@IsOptional()
	tags?: string[];

	@ApiPropertyOptional({ // <<< THÊM LABEL IDS
		type: [String],
		format: 'uuid',
		example: ['label-uuid-new', 'label-uuid-bestseller'],
		description: 'Mảng các ID của nhãn (Label IDs) gắn với sản phẩm.',
	})
	@IsArray()
	@IsUUID('4', { each: true, message: 'Mỗi labelId phải là một UUID hợp lệ phiên bản 4.' })
	@IsOptional()
	labelIds?: string[]; // <--- THÊM TRƯỜNG LABEL IDS


	@IsObject()
	@IsOptional()
	attributes?: Record<string, any>; // <--- THÊM TRƯỜNG ATTRIBUTES


	@ApiPropertyOptional({ type: [ProductImageDto], description: 'Danh sách hình ảnh sản phẩm' })
	@IsArray()
	@ValidateNested({ each: true })
	@Type(() => ProductImageDto)
	@IsOptional()
	images?: ProductImageDto[];

	@ApiPropertyOptional({ example: 0.5, description: 'Cân nặng của sản phẩm (kg)' })
	@IsNumber()
	@Min(0)
	@IsOptional()
	weight?: number;

	@ApiPropertyOptional({ example: { length: 20, width: 15, height: 5 }, description: 'Kích thước sản phẩm (cm)' })
	@IsObject()
	@IsOptional()
	dimensions?: {
		length?: number;
		width?: number;
		height?: number;
	};

	@ApiPropertyOptional({
		example: true,
		description: 'Trạng thái hiển thị sản phẩm (true: hiển thị, false: ẩn)',
		default: true,
	})
	@IsBoolean()
	@IsOptional()
	isActive?: boolean = true;
}

