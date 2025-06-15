import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsInt, Min, Max, IsString } from 'class-validator';
import { Type } from 'class-transformer'; // Để chuyển đổi kiểu dữ liệu

export class FindAllProductsBodyDto {

	@ApiPropertyOptional({
		description: 'Số trang (mặc định: 1)',
		example: 1,
		default: 1,
		type: Number,
	})

	// @ApiPropertyOptional({ example: 'Thời trang nam', description: 'Danh mục sản phẩm' }) // Bỏ trường category cũ
	// @IsString()
	// @IsOptional()
	// category?: string;

	@IsOptional()
	@Type(() => Number) // Đảm bảo chuyển đổi sang số nếu được gửi dưới dạng string
	@IsInt({ message: 'Trang phải là một số nguyên.' })
	@Min(1, { message: 'Trang phải lớn hơn hoặc bằng 1.' })
	page?: number = 1;

	@ApiPropertyOptional({
		description: 'Số lượng sản phẩm mỗi trang (mặc định: 10, tối đa: 100)',
		example: 10,
		default: 10,
		type: Number,
	})

	@IsOptional()
	@Type(() => Number)
	@IsInt({ message: 'Giới hạn phải là một số nguyên.' })
	@Min(1, { message: 'Giới hạn phải lớn hơn hoặc bằng 1.' })
	@Max(100, { message: 'Giới hạn không được vượt quá 100.' }) // Giới hạn an toàn
	limit?: number = 10;

	@ApiPropertyOptional({
		description: 'Từ khóa tìm kiếm (trong tên, SKU, mô tả, tags)',
		example: 'áo thun',
		type: String,
	})
	@IsOptional()
	@IsString({ message: 'Từ khóa tìm kiếm phải là một chuỗi.' })
	search?: string;

	@ApiPropertyOptional({
		description: 'Lọc sản phẩm theo danh mục',
		example: 'Thời trang nam',
		type: String,
	})
	@IsOptional()
	@IsString({ message: 'Danh mục phải là một chuỗi.' })
	category?: string;

	@ApiPropertyOptional({
		description: 'Sắp xếp theo trường nào (ví dụ: "name", "price")',
		example: 'price',
		type: String,
	})
	@IsOptional()
	@IsString()
	sortBy?: string; // Ví dụ: 'name', 'price', 'createdAt'

	@ApiPropertyOptional({
		description: 'Thứ tự sắp xếp ("asc" hoặc "desc")',
		example: 'asc',
		enum: ['asc', 'desc'],
	})
	@IsOptional()
	@IsString()
	sortOrder?: 'asc' | 'desc' = 'desc'; // Mặc định là 'desc'

	@ApiPropertyOptional({ description: 'Lọc theo khóa thuộc tính', type: String })
	@IsOptional() @IsString() attributeKey?: string;

	@ApiPropertyOptional({ description: 'Tìm kiếm theo giá trị hoặc tên hiển thị', type: String })
	@IsOptional() @IsString() searchValue?: string;

}
