import { OrderDto } from '@ecommerce-orders/dto/order.dto';

export class PaginatedOrderResponseDto {
	data: OrderDto[];
	total: number;
	page: number;
	limit: number;
}