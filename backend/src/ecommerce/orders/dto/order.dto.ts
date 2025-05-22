export class OrderDto {
	id: string;
	customerId: string;
	items: { productId: string; quantity: number }[];
	totalPrice: number;
	status?: string;
}