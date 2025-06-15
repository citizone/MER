import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ProductImageDto } from '@ecommerce-production/dto/create-production.dto';
import { LabelDto } from '@ecommerce-labels/dto/label.dto';

export class ProductDto {
	@ApiProperty({ description: 'ID duy nhất của sản phẩm', example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef' })
	id: string;

	@ApiProperty()
	name: string;

	@ApiPropertyOptional()
	description?: string;

	@ApiProperty()
	price: number;

	@ApiProperty()
	sku: string;

	@ApiPropertyOptional()
	stockQuantity?: number;

	@ApiPropertyOptional()
	category?: string;

	@ApiPropertyOptional({ type: [String] })
	tags?: string[];

	@ApiPropertyOptional({
		type: [LabelDto],
		description: 'Danh sách các nhãn (Label objects) được gắn với sản phẩm.',
	})
	labels?: LabelDto[]; // <--- THÊM MẢNG CÁC LABEL OBJECTS


	@ApiPropertyOptional({
		type: 'object',
		additionalProperties: { type: 'string' }, // Hoặc 'any'
		example: { mau_sac: 'Đỏ', kich_thuoc: 'L' },
		description: 'Các thuộc tính của sản phẩm',
	})
	attributes?: Record<string, any>; // <--- THÊM TRƯỜNG ATTRIBUTES

	@ApiPropertyOptional({ type: [ProductImageDto] })
	images?: ProductImageDto[];

	@ApiPropertyOptional()
	weight?: number;

	@ApiPropertyOptional({ description: 'ID của danh mục sản phẩm' })
	categoryId?: string;

	@ApiPropertyOptional({ description: 'Tên của danh mục sản phẩm' }) // <<< THÊM MỚI
	categoryName?: string;                                         // <<< THÊM MỚI

	@ApiPropertyOptional()
	dimensions?: {
		length?: number;
		width?: number;
		height?: number;
	};

	@ApiPropertyOptional()
	isActive?: boolean;

	@ApiProperty({ description: 'Ngày giờ sản phẩm được tạo' })
	createdAt: Date;

	@ApiProperty({ description: 'Ngày giờ sản phẩm được cập nhật lần cuối' })
	updatedAt: Date;

	constructor(partial: Partial<ProductDto>) {
		Object.assign(this, partial);
	}
}
