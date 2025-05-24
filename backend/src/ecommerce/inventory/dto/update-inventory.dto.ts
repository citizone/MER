import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNumber, IsOptional, IsString, Length, Min } from 'class-validator';

// DTO để điều chỉnh số lượng tồn kho
export class AdjustStockDto {
	@ApiProperty({
		example: 50,
		description: 'Số lượng cần điều chỉnh. Số dương để tăng (nhập kho), số âm để giảm (xuất kho/bán hàng).',
	})
	@IsNumber({}, {message: 'Số lượng điều chỉnh phải là một con số.'}) // Cho phép số âm
	adjustment: number; // Có thể là số dương (nhập) hoặc âm (xuất)

	@ApiPropertyOptional({ example: 'Nhập hàng lô mới ngày dd/mm/yy', description: 'Ghi chú cho việc điều chỉnh tồn kho' })
	@IsString()
	@IsOptional()
	notes?: string;
}

// DTO để cập nhật thông tin chi tiết của bản ghi tồn kho (ít dùng hơn AdjustStockDto)
export class UpdateInventoryDetailsDto {
	@ApiPropertyOptional({ example: 5, description: 'Cập nhật ngưỡng tồn kho an toàn' })
	@IsInt()
	@Min(0)
	@IsOptional()
	safetyStock?: number;

	@ApiPropertyOptional({ example: 'Kho Phụ B', description: 'Cập nhật vị trí lưu kho' })
	@IsString()
	@IsOptional()
	@Length(2, 100)
	location?: string;

	// stockQuantity và reservedQuantity thường được cập nhật qua các nghiệp vụ riêng (như AdjustStockDto hoặc khi tạo/hủy đơn hàng)
	// hơn là cập nhật trực tiếp qua DTO này.
}
