import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Length, Min } from 'class-validator';

export class CreateInventoryDto {
	@ApiProperty({
		example: 'product-uuid-12345',
		description: 'ID của sản phẩm (Product ID - UUID) mà bản ghi tồn kho này thuộc về.',
	})
	@IsUUID('4', { message: 'productId phải là một UUID hợp lệ phiên bản 4.' })
	@IsNotEmpty({ message: 'productId không được để trống.' })
	productId: string;

	@ApiProperty({ example: 100, description: 'Số lượng tồn kho ban đầu', default: 0 })
	@IsInt({ message: 'Số lượng tồn kho phải là số nguyên.'})
	@Min(0, { message: 'Số lượng tồn kho không được âm.'})
	stockQuantity: number = 0;

	@ApiPropertyOptional({ example: 0, description: 'Số lượng đặt trước ban đầu', default: 0 })
	@IsInt()
	@Min(0)
	@IsOptional()
	reservedQuantity?: number = 0;

	@ApiPropertyOptional({ example: 10, description: 'Ngưỡng tồn kho an toàn' })
	@IsInt()
	@Min(0)
	@IsOptional()
	safetyStock?: number;

	@ApiPropertyOptional({ example: 'Kho Chính A', description: 'Vị trí lưu kho (nếu có)' })
	@IsString()
	@IsOptional()
	@Length(2, 100)
	location?: string;
}
