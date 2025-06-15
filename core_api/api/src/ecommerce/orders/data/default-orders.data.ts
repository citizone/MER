import { CreateOrderDto } from '@ecommerce-orders/dto/create-order.dto';

export const defaultOrdersData: CreateOrderDto[] = [
	{
		customerId: 'customer-1',
		items: [
			{ productId: 'product-1', quantity: 2 },
			{ productId: 'product-2', quantity: 1 },
		],
		totalPrice: 250000,
		status: 'pending',
	},
	{
		customerId: 'customer-2',
		items: [
			{ productId: 'product-3', quantity: 3 },
		],
		totalPrice: 180000,
		status: 'shipped',
	},
	{
		customerId: 'customer-3',
		items: [
			{ productId: 'product-4', quantity: 1 },
			{ productId: 'product-5', quantity: 2 },
		],
		totalPrice: 320000,
		status: 'delivered',
	},
];