import { Test, TestingModule } from '@nestjs/testing';
import { OrdersController } from '@ecommerce-orders/orders.controller';
import { OrdersService } from '@ecommerce-orders/orders.service';
import { CreateOrderDto } from '@ecommerce-orders/dto/create-order.dto';
import { UpdateOrderDto } from '@ecommerce-orders/dto/update-order.dto';
import { OrderDto } from '@ecommerce-orders/dto/order.dto';
import { PaginatedOrderResponseDto } from '@ecommerce-orders/dto/paginated-order-response.dto';
import { NotFoundException } from '@nestjs/common';

describe('OrdersController', () => {
	let controller: OrdersController;
	let service: OrdersService;

	const mockOrdersService = {
		create: jest.fn(),
		findAll: jest.fn(),
		findOne: jest.fn(),
		update: jest.fn(),
		remove: jest.fn(),
	};

	beforeEach(async () => {
		const module: TestingModule = await Test.createTestingModule({
			controllers: [OrdersController],
			providers: [
				{
					provide: OrdersService,
					useValue: mockOrdersService,
				},
			],
		}).compile();

		controller = module.get<OrdersController>(OrdersController);
		service = module.get<OrdersService>(OrdersService);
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
			const order: OrderDto = {
				id: 'mocked-uuid',
				...createOrderDto,
			};

			mockOrdersService.create.mockResolvedValue(order);

			const result = await controller.create(createOrderDto);
			expect(result).toEqual(order);
			expect(service.create).toHaveBeenCalledWith(createOrderDto);
		});
	});

	describe('findAll', () => {
		it('should return paginated orders', async () => {
			const paginatedResponse: PaginatedOrderResponseDto = {
				data: [
					{
						id: 'mocked-uuid',
						customerId: 'customer-1',
						items: [{ productId: 'product-1', quantity: 2 }],
						totalPrice: 200,
						status: 'pending',
					},
				],
				total: 1,
				page: 1,
				limit: 10,
			};

			mockOrdersService.findAll.mockResolvedValue(paginatedResponse);

			const result = await controller.findAll(1, 10, 'customer-1');
			expect(result).toEqual(paginatedResponse);
			expect(service.findAll).toHaveBeenCalledWith(1, 10, 'customer-1');
		});
	});

	describe('findOne', () => {
		it('should return an order by ID', async () => {
			const order: OrderDto = {
				id: 'mocked-uuid',
				customerId: 'customer-1',
				items: [{ productId: 'product-1', quantity: 2 }],
				totalPrice: 200,
				status: 'pending',
			};

			mockOrdersService.findOne.mockResolvedValue(order);

			const result = await controller.findOne('mocked-uuid');
			expect(result).toEqual(order);
			expect(service.findOne).toHaveBeenCalledWith('mocked-uuid');
		});

		it('should throw NotFoundException if order not found', async () => {
			mockOrdersService.findOne.mockRejectedValue(new NotFoundException('Order with ID non-existent-id not found'));

			await expect(controller.findOne('non-existent-id')).rejects.toThrow(
				new NotFoundException('Order with ID non-existent-id not found'),
			);
		});
	});

	describe('update', () => {
		it('should update an order', async () => {
			const updateOrderDto: UpdateOrderDto = { status: 'shipped' };
			const updatedOrder: OrderDto = {
				id: 'mocked-uuid',
				customerId: 'customer-1',
				items: [{ productId: 'product-1', quantity: 2 }],
				totalPrice: 200,
				status: 'shipped',
			};

			mockOrdersService.update.mockResolvedValue(updatedOrder);

			const result = await controller.update('mocked-uuid', updateOrderDto);
			expect(result).toEqual(updatedOrder);
			expect(service.update).toHaveBeenCalledWith('mocked-uuid', updateOrderDto);
		});

		it('should throw NotFoundException if order not found', async () => {
			mockOrdersService.update.mockRejectedValue(new NotFoundException('Order with ID non-existent-id not found'));

			await expect(controller.update('non-existent-id', {})).rejects.toThrow(
				new NotFoundException('Order with ID non-existent-id not found'),
			);
		});
	});

	describe('remove', () => {
		it('should remove an order', async () => {
			mockOrdersService.remove.mockResolvedValue(undefined);

			await controller.remove('mocked-uuid');
			expect(service.remove).toHaveBeenCalledWith('mocked-uuid');
		});

		it('should throw NotFoundException if order not found', async () => {
			mockOrdersService.remove.mockRejectedValue(new NotFoundException('Order with ID non-existent-id not found'));

			await expect(controller.remove('non-existent-id')).rejects.toThrow(
				new NotFoundException('Order with ID non-existent-id not found'),
			);
		});
	});
});