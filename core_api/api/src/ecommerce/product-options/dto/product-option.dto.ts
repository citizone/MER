import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ProductOptionDto {
	@ApiProperty({ description: 'ID duy nhất của tùy chọn sản phẩm', example: 'c1d2e3f4-g5h6-7890-1234-567890abcdef' })
	id: string;

	@ApiProperty({ description: 'Khóa (key) của thuộc tính mà tùy chọn này thuộc về', example: 'mau_sac' })
	attributeKey: string;

	@ApiProperty({ description: 'Giá trị của tùy chọn', example: 'Đỏ' })
	value: string;

	@ApiPropertyOptional({ description: 'Tên hiển thị cho tùy chọn', example: 'Màu Đỏ Tươi' })
	displayName?: string;

	@ApiPropertyOptional({ type: 'object', description: 'Dữ liệu meta bổ sung', additionalProperties: true })
	meta?: Record<string, any>;

	@ApiPropertyOptional({ description: 'Thứ tự sắp xếp' })
	sortOrder?: number;

	@ApiProperty({ description: 'Ngày giờ tùy chọn được tạo' })
	createdAt: Date;

	@ApiProperty({ description: 'Ngày giờ tùy chọn được cập nhật lần cuối' })
	updatedAt: Date;

	constructor(partial: Partial<ProductOptionDto>) {
		Object.assign(this, partial);
	}
}
