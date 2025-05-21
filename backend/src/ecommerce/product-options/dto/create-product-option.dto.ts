import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, Length, IsObject, IsInt, Min, Matches } from 'class-validator';

export class CreateProductOptionDto {
	@ApiProperty({
		example: 'mau_sac',
		description: 'Khóa (key) của thuộc tính mà tùy chọn này thuộc về (ví dụ: "mau_sac", "kich_thuoc"). Phải khớp với key của một Attribute đã định nghĩa.',
	})
	@IsString({ message: 'Khóa thuộc tính phải là một chuỗi.' })
	@IsNotEmpty({ message: 'Khóa thuộc tính không được để trống.' })
	@Length(2, 50, { message: 'Khóa thuộc tính phải có từ 2 đến 50 ký tự.' })
	@Matches(/^[a-z0-9_]+$/, {
		message: 'Khóa thuộc tính chỉ được chứa chữ thường, số và dấu gạch dưới (_).',
	})
	attributeKey: string;

	@ApiProperty({
		example: 'Đỏ',
		description: 'Giá trị của tùy chọn (ví dụ: "Đỏ", "XL", "16GB"). Giá trị này, kết hợp với attributeKey, phải là duy nhất.',
	})
	@IsString({ message: 'Giá trị tùy chọn phải là một chuỗi.' })
	@IsNotEmpty({ message: 'Giá trị tùy chọn không được để trống.' })
	@Length(1, 100, { message: 'Giá trị tùy chọn phải có từ 1 đến 100 ký tự.' })
	value: string;

	@ApiPropertyOptional({
		example: 'Màu Đỏ Tươi',
		description: 'Tên hiển thị cho tùy chọn (nếu khác với giá trị). Nếu không cung cấp, giá trị "value" sẽ được sử dụng làm tên hiển thị.',
	})
	@IsString({ message: 'Tên hiển thị phải là một chuỗi.' })
	@IsOptional()
	@Length(1, 150, { message: 'Tên hiển thị phải có từ 1 đến 150 ký tự.' })
	displayName?: string;

	@ApiPropertyOptional({
		type: 'object',
		example: { hex_code: '#FF0000', swatch_image: '/swatches/red.png' },
		description: 'Dữ liệu meta bổ sung cho tùy chọn (ví dụ: mã màu hex, URL hình ảnh mẫu màu, thông số kỹ thuật phụ).',
		additionalProperties: true,
	})

	@IsObject({ message: 'Meta phải là một đối tượng.' })
	@IsOptional()
	meta?: Record<string, any>;

	@ApiPropertyOptional({
		example: 1,
		description: 'Thứ tự sắp xếp của tùy chọn này trong nhóm các tùy chọn của cùng một thuộc tính. Mặc định là 0.',
		default: 0,
	})
	@IsInt({ message: 'Thứ tự sắp xếp phải là một số nguyên.' })
	@Min(0, { message: 'Thứ tự sắp xếp phải lớn hơn hoặc bằng 0.' })
	@IsOptional()
	sortOrder?: number = 0;
}
