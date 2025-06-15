import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// DTO rút gọn cho sản phẩm trong InventoryDto
export class InventoryProductInfoDto {
	@ApiProperty()
	id: string;

	@ApiProperty()
	name: string;

	@ApiProperty()
	sku: string;
}

export class InventoryDto {
	@ApiProperty({ description: 'ID duy nhất của bản ghi tồn kho', example: 'inv-uuid-12345' })
	id: string;

	@ApiProperty({ type: () => InventoryProductInfoDto, description: 'Thông tin sản phẩm liên quan đến tồn kho này' })
	product: InventoryProductInfoDto; // Hoặc chỉ productId: string;

	@ApiProperty({ example: 100, description: 'Số lượng tồn kho hiện tại có sẵn để bán' })
	stockQuantity: number;

	@ApiPropertyOptional({ example: 10, description: 'Số lượng đã được đặt trước (ví dụ: trong các đơn hàng chưa hoàn tất)' })
	reservedQuantity?: number;

	@ApiPropertyOptional({ example: 5, description: 'Ngưỡng tồn kho an toàn (cảnh báo khi tồn kho thấp hơn mức này)' })
	safetyStock?: number;

	@ApiPropertyOptional({ example: 'Kho Chính A', description: 'Vị trí lưu kho (nếu có nhiều kho)' })
	location?: string;

	@ApiProperty({ description: 'Ngày giờ tồn kho được cập nhật lần cuối' })
	lastStockUpdatedAt: Date;

	@ApiProperty({ description: 'Ngày giờ bản ghi tồn kho được tạo' })
	createdAt: Date;
	productId: string;

	constructor(partial: Partial<InventoryDto>) {
		Object.assign(this, partial);
	}
}
