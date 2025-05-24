import { PartialType } from '@nestjs/mapped-types';
import { CreateDiscountDto } from '@ecommerce-discounts/dto/create-discount.dto';
import { IsOptional, IsBoolean, IsDateString, IsInt, Min, IsArray, IsUUID, ValidateIf } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { DiscountScope } from '@ecommerce-discounts/dto/create-discount.dto'; // Import enum

export class UpdateDiscountDto extends PartialType(CreateDiscountDto) {
	// Các trường như type, value, code thường không nên thay đổi sau khi tạo
	// hoặc cần logic nghiệp vụ đặc biệt.
	// Ở đây cho phép cập nhật các trường khác.

	@ApiPropertyOptional({ example: 'Chương trình giảm giá mùa hè đã cập nhật.' })
	@IsOptional()
	name?: string; // Kế thừa từ PartialType

	@ApiPropertyOptional({ example: '2025-09-30T23:59:59.000Z', description: 'Cập nhật ngày kết thúc' })
	@IsDateString({}, { message: 'Ngày kết thúc phải là chuỗi ngày giờ hợp lệ (ISO 8601).' })
	@IsOptional()
	endDate?: Date;

	@ApiPropertyOptional({ example: 150, description: 'Cập nhật số lượt sử dụng tối đa' })
	@IsInt()
	@Min(1)
	@IsOptional()
	usageLimit?: number;

	@ApiPropertyOptional({ example: false, description: 'Cập nhật trạng thái kích hoạt' })
	@IsBoolean()
	@IsOptional()
	isActive?: boolean;

	// Cho phép cập nhật productIds và categoryIds nếu scope thay đổi hoặc giữ nguyên
	@ApiPropertyOptional({
		type: [String],
		format: 'uuid',
		example: ['new-product-uuid-1'],
		description: 'Cập nhật mảng các ID sản phẩm (chỉ khi scope="specific_products"). Gửi mảng rỗng để xóa.',
	})
	@ValidateIf(o => o.scope === DiscountScope.SPECIFIC_PRODUCTS || (o.scope === undefined && o.productIds !== undefined)) // Validate nếu scope là specific hoặc nếu productIds được cung cấp
	@IsArray()
	@IsUUID('4', { each: true, message: 'Mỗi productId phải là một UUID hợp lệ.' })
	@IsOptional()
	productIds?: string[];

	@ApiPropertyOptional({
		type: [String],
		format: 'uuid',
		example: ['new-category-uuid-1'],
		description: 'Cập nhật mảng các ID danh mục (chỉ khi scope="specific_categories"). Gửi mảng rỗng để xóa.',
	})
	@ValidateIf(o => o.scope === DiscountScope.SPECIFIC_CATEGORIES || (o.scope === undefined && o.categoryIds !== undefined))
	@IsArray()
	@IsUUID('4', { each: true, message: 'Mỗi categoryId phải là một UUID hợp lệ.' })
	@IsOptional()
	categoryIds?: string[];
}
