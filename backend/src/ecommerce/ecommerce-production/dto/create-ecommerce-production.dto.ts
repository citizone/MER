import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
	IsString,
	IsNotEmpty,
	IsNumber,
	Min,
	IsOptional,
	IsArray,
	ArrayMinSize,
	ValidateNested,
	IsInt,
	Length,
	IsBoolean, IsObject,
} from 'class-validator';
import { Type } from 'class-transformer';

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
	sku: string; // Stock Keeping Unit - Mã định danh kho hàng

	@ApiPropertyOptional({ example: 100, description: 'Số lượng tồn kho' })
	@IsInt()
	@Min(0)
	@IsOptional()
	stockQuantity?: number = 0;

	@ApiPropertyOptional({ example: 'Thời trang nam', description: 'Danh mục sản phẩm' })
	@IsString()
	@IsOptional()
	category?: string;

	@ApiPropertyOptional({
		type: [String],
		example: ['áo thun', 'cotton', 'mùa hè'],
		description: 'Các thẻ (tags) liên quan đến sản phẩm',
	})
	@IsArray()
	@IsString({ each: true })
	@IsOptional()
	tags?: string[];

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
	weight?: number; // kg

	@ApiPropertyOptional({ example: { length: 20, width: 15, height: 5 }, description: 'Kích thước sản phẩm (cm)' })
	@IsObject() // Sử dụng IsObject hoặc ValidateNested với một DTO riêng cho dimensions nếu phức tạp
	@IsOptional()
	dimensions?: {
		length?: number; // cm
		width?: number;  // cm
		height?: number; // cm
	};

	@ApiPropertyOptional({ example: true, description: 'Trạng thái hiển thị sản phẩm (true: hiển thị, false: ẩn)' })
	@IsBoolean()
	@IsOptional()
	isActive?: boolean = true;
}
