import { PartialType } from '@nestjs/mapped-types';
import { CreateAttributeDto } from './create-attribute.dto';
import { IsString, IsOptional, Length, Matches } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';


// Không cho phép cập nhật 'key' vì nó là định danh quan trọng.
// Nếu cần cập nhật key, đó thường là một thao tác phức tạp hơn (ví dụ: di chuyển dữ liệu).
class CreateAttributeDtoWithoutKey extends CreateAttributeDto {
	// Tạm thời loại bỏ key để PartialType không làm nó optional
	// Hoặc định nghĩa các trường cần update thủ công
}

export class UpdateAttributeDto {
	@ApiPropertyOptional({ example: 'Màu sắc sản phẩm', description: 'Tên hiển thị mới của thuộc tính' })
	@IsString()
	@IsOptional()
	@Length(2, 100)
	name?: string;

	// Key thường không nên được cập nhật. Nếu muốn, hãy cẩn thận.
	// @ApiPropertyOptional({ example: 'mau_sac_moi', description: 'Khóa (key) mới của thuộc tính' })
	// @IsString()
	// @IsOptional()
	// @Length(2, 50)
	// @Matches(/^[a-z0-9_]+$/, {
	//     message: 'Khóa thuộc tính chỉ được chứa chữ thường, số và dấu gạch dưới (_).',
	// })
	// key?: string;

	@ApiPropertyOptional({ example: 'Mô tả cập nhật cho các màu sắc', description: 'Mô tả mới cho thuộc tính' })
	@IsString()
	@IsOptional()
	description?: string;

	// @ApiPropertyOptional({ example: 'number', enum: ['string', 'number', 'boolean', 'select'] })
	// @IsString()
	// @IsOptional()
	// valueType?: 'string' | 'number' | 'boolean' | 'select';
}
