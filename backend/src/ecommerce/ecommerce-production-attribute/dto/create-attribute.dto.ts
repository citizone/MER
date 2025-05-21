import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, Length, Matches } from 'class-validator';

export class CreateAttributeDto {
	@ApiProperty({ example: 'Màu sắc', description: 'Tên hiển thị của thuộc tính' })
	@IsString()
	@IsNotEmpty()
	@Length(2, 100)
	name: string;

	@ApiProperty({
		example: 'mau_sac',
		description: 'Khóa (key) duy nhất của thuộc tính, dùng để lưu trữ trong sản phẩm (chỉ chữ thường, số, dấu gạch dưới)',
	})
	@IsString()
	@IsNotEmpty()
	@Length(2, 50)
	@Matches(/^[a-z0-9_]+$/, {
		message: 'Khóa thuộc tính chỉ được chứa chữ thường, số và dấu gạch dưới (_).',
	})
	key: string; // Sẽ được dùng làm key trong object attributes của Product

	@ApiPropertyOptional({ example: 'Các màu sắc cơ bản của sản phẩm', description: 'Mô tả chi tiết về thuộc tính' })
	@IsString()
	@IsOptional()
	description?: string;

	// Bạn có thể mở rộng thêm các trường như 'unit' (đơn vị), 'type' (kiểu dữ liệu của giá trị thuộc tính: string, number, boolean)
	// Ví dụ:
	// @ApiPropertyOptional({ example: 'string', enum: ['string', 'number', 'boolean', 'select'], description: 'Kiểu dữ liệu của giá trị thuộc tính' })
	// @IsString()
	// @IsOptional()
	// valueType?: 'string' | 'number' | 'boolean' | 'select' = 'string';
}
