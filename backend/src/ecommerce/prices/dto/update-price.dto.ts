import { PartialType } from '@nestjs/mapped-types';
import { CreatePriceDto } from '@ecommerce-prices/dto/create-price.dto';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsDateString, IsInt, IsNumber, IsOptional, Min } from 'class-validator';
import { DTO_API_PROPERTIES } from '@common/constants/products.constants';

const PRICE_PROPS = DTO_API_PROPERTIES.ECOMMERCE_PRICE?.UPDATE || DTO_API_PROPERTIES.ECOMMERCE_PRICE?.CREATE || {
	PRICE_EXAMPLE: 240000,
	PRICE_DESC: 'Cập nhật giá trị tiền tệ.',
	START_DATE_EXAMPLE: '2025-06-05T00:00:00.000Z',
	START_DATE_DESC: 'Cập nhật ngày bắt đầu hiệu lực.',
	END_DATE_EXAMPLE: '2025-09-05T23:59:59.000Z',
	END_DATE_DESC: 'Cập nhật ngày kết thúc hiệu lực.',
	IS_ACTIVE_EXAMPLE: false,
	IS_ACTIVE_DESC: 'Cập nhật trạng thái kích hoạt.',
	PRIORITY_EXAMPLE: 2,
	PRIORITY_DESC: 'Cập nhật độ ưu tiên.',
};

// productId và priceListName thường không nên thay đổi sau khi tạo.
// Nếu cần thay đổi, có thể xem xét việc tạo mới và xóa cũ.
export class UpdatePriceDto extends PartialType(CreatePriceDto) {

	@ApiPropertyOptional({ example: PRICE_PROPS.PRICE_EXAMPLE, description: PRICE_PROPS.PRICE_DESC })
	@IsNumber({}, { message: 'Giá phải là một con số.' })
	@Min(0, { message: 'Giá không được âm.' })
	@IsOptional()
	price?: number;

	@ApiPropertyOptional({ example: PRICE_PROPS.START_DATE_EXAMPLE, description: PRICE_PROPS.START_DATE_DESC })
	@IsDateString({}, { message: 'Ngày bắt đầu phải là chuỗi ngày giờ hợp lệ (ISO 8601).' })
	@IsOptional()
	startDate?: Date;

	@ApiPropertyOptional({ example: PRICE_PROPS.END_DATE_EXAMPLE, description: PRICE_PROPS.END_DATE_DESC })
	@IsDateString({}, { message: 'Ngày kết thúc phải là chuỗi ngày giờ hợp lệ (ISO 8601).' })
	@IsOptional() private _endDate?: Date | null; // Cho phép null để xóa ngày kết thúc

	@ApiPropertyOptional({ example: PRICE_PROPS.PRIORITY_EXAMPLE, description: PRICE_PROPS.PRIORITY_DESC })
	@IsInt({ message: 'Độ ưu tiên phải là số nguyên.' })
	@Min(0)
	@IsOptional()
	priority?: number;

	@ApiPropertyOptional({ example: PRICE_PROPS.IS_ACTIVE_EXAMPLE, description: PRICE_PROPS.IS_ACTIVE_DESC })
	@IsBoolean()
	@IsOptional()
	isActive?: boolean;

	// Các trường không nên thay đổi thường xuyên: productId, currency, priceListName
	// Nếu cần, bạn có thể bỏ comment và thêm validation nếu cho phép cập nhật.
	// @ApiPropertyOptional({ description: "ID sản phẩm không thể thay đổi qua update."})
	// @IsEmpty({ message: "Không thể thay đổi productId."}) // Hoặc không có trường này
	// productId?: string;

	// @ApiPropertyOptional({ description: "Tên bảng giá không thể thay đổi."})
	// @IsEmpty({ message: "Không thể thay đổi priceListName."})
	// priceListName?: string;
}
