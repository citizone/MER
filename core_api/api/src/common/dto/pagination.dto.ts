import { IsOptional, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class PaginatedDto {
	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(1)
	page?: number = 1; // Trang hiện tại, mặc định là 1

	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(1)
	@Max(100) // Giới hạn số lượng mục trên mỗi trang để tránh tải quá nhiều
	limit?: number = 10; // Số lượng mục trên mỗi trang, mặc định là 10
}