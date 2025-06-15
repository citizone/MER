import { Test, TestingModule } from '@nestjs/testing';
import { OrdersService } from '@ecommerce-orders/orders.service';
import { CreateOrderDto } from '@ecommerce-orders/dto/create-order.dto';
import { UpdateOrderDto } from '@ecommerce-orders/dto/update-order.dto';
import { OrderDto } from '@ecommerce-orders/dto/order.dto';
import { PaginatedOrderResponseDto } from '@ecommerce-orders/dto/paginated-order-response.dto';
import { NotFoundException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';

jest.mock('uuid', () => ({
	v4: jest.fn(() => 'mocked-uuid'),
}));

describe('OrdersService', () => {
	let service: OrdersService;

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			providers: [OrdersService],
		}).compile();

		service = module.get<OrdersService>(OrdersService);
		(service as any).orders = [];
	});

	afterEach(() => {
		jest.clearAllMocks();
	});

	describe('create', () => {
		it('should create a new order', async () => {
			const createOrderDto: CreateOrderDto = {
				customerId: 'customer-1',
				items: [{ productId: 'product-1', quantity: 2 }],
				totalPrice: 200,
				status: 'pending',
			};

			const expectedOrder: OrderDto = {
				id: 'mocked-uuid',
				customerId: 'customer-1',
				items: [{ productId: 'product-1', quantity: 2 }],
				totalPrice: 200,
				status: 'pending',
			};

			const result = await service.create(createOrderDto);
			expect(result).toEqual(expectedOrder);
			expect(uuidv4).toHaveBeenCalled();
		});
	});

	describe('findAll', () => {
		it('should return paginated orders', async () => {
			const order: OrderDto = {
				id: 'mocked-uuid',
				customerId: 'customer-1',
				items: [{ productId: 'product-1', quantity: 2 }],
				totalPrice: 200,
				status: 'pending',
			};
			await service.create({
				customerId: 'customer-1',
				items: [{ productId: 'product-1', quantity: 2 }],
				totalPrice: 200,
				status: 'pending',
			});

			const result: PaginatedOrderResponseDto = await service.findAll(1, 10);
			expect(result).toEqual({
				data: [order],
				total: 1,
				page: 1,
				limit: 10,
			});
		});

		it('should filter orders by search term', async () => {
			await service.create({
				customerId: 'customer-1',
				items: [{ productId: 'product-1', quantity: 2 }],
				totalPrice: 200,
				status: 'pending',
			});
			await service.create({
				customerId: 'customer-2',
				items: [{ productId: 'product-2', quantity: 1 }],
				totalPrice: 100,
				status: 'shipped',
			});

			const result: PaginatedOrderResponseDto = await service.findAll(1, 10, 'customer-1');
			expect(result.data).toHaveLength(1);
			expect(result.data[0].customerId).toBe('customer-1');
		});
	});

	describe('findOne', () => {
		it('should return an order by ID', async () => {
			const createOrderDto: CreateOrderDto = {
				customerId: 'customer-1',
				items: [{ productId: 'product-1', quantity: 2 }],
				totalPrice: 200,
				status: 'pending',
			};
			const order = await service.create(createOrderDto);

			const result = await service.findOne(order.id);
			expect(result).toEqual(order);
		});

		it('should throw NotFoundException if order not found', async () => {
			await expect(service.findOne('non-existent-id')).rejects.toThrow(
				new NotFoundException('Order with ID non-existent-id not found'),
			);
		});
	});

	describe('update', () => {
		it('should update an order', async () => {
			const createOrderDto: CreateOrderDto = {
				customerId: 'customer-1',
				items: [{ productId: 'product-1', quantity: 2 }],
				totalPrice: 200,
				status: 'pending',
			};
			const order = await service.create(createOrderDto);

			const updateOrderDto: UpdateOrderDto = {
				status: 'shipped',
			};
			const updatedOrder = await service.update(order.id, updateOrderDto);

			expect(updatedOrder.status).toBe('shipped');
			expect(updatedOrder.customerId).toBe('customer-1');
		});

		it('should throw NotFoundException if order not found', async () => {
			const updateOrderDto: UpdateOrderDto = { status: 'shipped' };
			await expect(service.update('non-existent-id', updateOrderDto)).rejects.toThrow(
				new NotFoundException('Order with ID non-existent-id not found'),
			);
		});
	});

	describe('remove', () => {
		it('should remove an order', async () => {
			const createOrderDto: CreateOrderDto = {
				customerId: 'customer-1',
				items: [{ productId: 'product-1', quantity: 2 }],
				totalPrice: 200,
				status: 'pending',
			};
			const order = await service.create(createOrderDto);

			await service.remove(order.id);
			await expect(service.findOne(order.id)).rejects.toThrow(
				new NotFoundException('Order with ID mocked-uuid not found'),
			);
		});

		it('should throw NotFoundException if order not found', async () => {
			await expect(service.remove('non-existent-id')).rejects.toThrow(
				new NotFoundException('Order with ID non-existent-id not found'),
			);
		});
	});
});