import { PartialType } from '@nestjs/mapped-types';
import { CreateFlashSaleDto } from '@ecommerce-flash-sales/dto/create-flash-sale.dto';
import { IsArray, IsBoolean, IsDateString, IsOptional, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { FlashSaleProductInputDto } from '@ecommerce-flash-sales/dto/flash-sale-product.dto'; // DTO cho sản phẩm đầu vào
import { ApiPropertyOptional } from '@nestjs/swagger';

// Khi cập nhật, có thể muốn cập nhật thông tin chung của flash sale
// hoặc cập nhật/thêm/xóa sản phẩm trong flash sale.
// Để đơn giản, DTO này cho phép cập nhật các trường chính.
// Việc quản lý danh sách sản phẩm có thể cần các endpoint riêng (ví dụ: POST /flash-sales/:id/products, DELETE /flash-sales/:id/products/:productId)
// Hoặc cho phép ghi đè toàn bộ mảng products.
export class UpdateFlashSaleDto extends PartialType(CreateFlashSaleDto) {
	// PartialType sẽ làm tất cả các trường của CreateFlashSaleDto thành optional.
	// Chúng ta có thể ghi đè hoặc thêm validation nếu cần.

	@ApiPropertyOptional({ description: 'Cập nhật ngày bắt đầu' })
	@IsDateString()
	@IsOptional()
	startDate?: Date;

	@ApiPropertyOptional({ description: 'Cập nhật ngày kết thúc' })
	@IsDateString()
	@IsOptional()
	endDate?: Date;

	@ApiPropertyOptional({ description: 'Cập nhật trạng thái kích hoạt' })
	@IsBoolean()
	@IsOptional()
	isActive?: boolean;

	// Cho phép cập nhật danh sách sản phẩm.
	// Nếu gửi mảng này, nó sẽ THAY THẾ hoàn toàn danh sách sản phẩm hiện tại của flash sale.
	// Nếu muốn thêm/xóa từng sản phẩm, cần endpoint riêng.
	@ApiPropertyOptional({
		type: [FlashSaleProductInputDto],
		description: 'Cập nhật danh sách sản phẩm trong flash sale. Sẽ thay thế danh sách cũ.',
	})
	@IsArray()
	@ValidateNested({ each: true })
	@Type(() => FlashSaleProductInputDto)
	@IsOptional()
	products?: FlashSaleProductInputDto[];
}
