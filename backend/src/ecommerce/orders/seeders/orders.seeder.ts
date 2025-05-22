import { Injectable, Logger } from '@nestjs/common';
import { OrdersService } from '@ecommerce-orders/orders.service';
import { defaultOrdersData } from '@ecommerce-orders/data/default-orders.data';

@Injectable()
export class OrdersSeederService {
	private readonly logger = new Logger(OrdersSeederService.name);

	constructor(private readonly ordersService: OrdersService) {
	}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding dữ liệu đơn hàng...');
		for (const orderData of defaultOrdersData) {
			try {
				let existingOrder: any = null;
				try {
					const result = await this.ordersService.findAll(1, 100, orderData.customerId);
					existingOrder = result.data.find((o) => o.customerId === orderData.customerId && o.totalPrice === orderData.totalPrice);
				} catch {
					existingOrder = null;
				}
				if (existingOrder) {
					this.logger.log(`Đơn hàng cho khách hàng "${orderData.customerId}" (tổng giá: ${orderData.totalPrice}) đã tồn tại. Bỏ qua.`);
				} else {
					const created = await this.ordersService.create(orderData);
					this.logger.log(`Đã seed thành công đơn hàng: ${created.id} (Khách hàng: ${created.customerId})`);
				}
			} catch (error) {
				this.logger.error(`Lỗi khi seeding đơn hàng cho khách hàng "${orderData.customerId}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Quá trình seeding dữ liệu đơn hàng đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả dữ liệu đơn hàng...');
		const result = await this.ordersService.findAll(1, 10000);
		for (const order of result.data) {
			try {
				await this.ordersService.remove(order.id);
				this.logger.log(`Đã xóa đơn hàng "${order.id}".`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa đơn hàng ID "${order.id}": ${error.message}`);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả dữ liệu đơn hàng.');
	}
}