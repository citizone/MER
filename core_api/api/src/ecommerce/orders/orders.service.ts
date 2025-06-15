import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateOrderDto } from '@ecommerce-orders/dto/create-order.dto';
import { UpdateOrderDto } from '@ecommerce-orders/dto/update-order.dto';
import { OrderDto } from '@ecommerce-orders/dto/order.dto';
import { PaginatedOrderResponseDto } from '@ecommerce-orders/dto/paginated-order-response.dto';
import { v4 as uuidv4 } from 'uuid';

interface Order {
	id: string;
	customerId: string;
	items: { productId: string; quantity: number }[];
	totalPrice: number;
	status?: string;
}

@Injectable()
export class OrdersService {
	private orders: Order[] = [];

	async create(createOrderDto: CreateOrderDto): Promise<OrderDto> {
		const order: Order = {
			id: uuidv4(),
			...createOrderDto,
		};
		this.orders.push(order);
		return order;
	}

	async findAll(page: number, limit: number, search?: string): Promise<PaginatedOrderResponseDto> {
		let filteredOrders = this.orders;
		if (search) {
			filteredOrders = this.orders.filter((o) =>
				o.customerId.toLowerCase().includes(search.toLowerCase()) ||
				(o.status && o.status.toLowerCase().includes(search.toLowerCase())),
			);
		}
		const start = (page - 1) * limit;
		const end = start + limit;
		return {
			data: filteredOrders.slice(start, end),
			total: filteredOrders.length,
			page,
			limit,
		};
	}

	async findOne(id: string): Promise<OrderDto> {
		const order = this.orders.find((o) => o.id === id);
		if (!order) {
			throw new NotFoundException(`Order with ID ${id} not found`);
		}
		return order;
	}

	async update(id: string, updateOrderDto: UpdateOrderDto): Promise<OrderDto> {
		const order = await this.findOne(id);
		Object.assign(order, updateOrderDto);
		return order;
	}

	async remove(id: string): Promise<void> {
		const index = this.orders.findIndex((o) => o.id === id);
		if (index === -1) {
			throw new NotFoundException(`Order with ID ${id} not found`);
		}
		this.orders.splice(index, 1);
	}
}