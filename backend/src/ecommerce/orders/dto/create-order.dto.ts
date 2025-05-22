import { IsString, IsArray, IsNumber, IsOptional, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

class OrderItem {
	@IsString({ message: 'Product ID phải là chuỗi' })
	productId: string;

	@IsNumber({}, { message: 'Số lượng phải là số' })
	quantity: number;
}

export class CreateOrderDto {
	@IsString({ message: 'Customer ID phải là chuỗi' })
	customerId: string;

	@IsArray({ message: 'Danh sách sản phẩm phải là mảng' })
	@ValidateNested({ each: true })
	@Type(() => OrderItem)
	items: OrderItem[];

	@IsNumber({}, { message: 'Tổng giá phải là số' })
	totalPrice: number;

	@IsString({ message: 'Trạng thái phải là chuỗi' })
	@IsOptional()
	status?: string;
}