import { Injectable, Logger } from '@nestjs/common';
import { CustomerService } from '@ecommerce-customer/customer.service';
import { defaultCustomersData } from '@ecommerce-customer/data/default-customers.data';

@Injectable()
export class CustomersSeederService {
	private readonly logger = new Logger(CustomersSeederService.name);

	constructor(private readonly customerService: CustomerService) {
	}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding dữ liệu khách hàng...');
		for (const customerData of defaultCustomersData) {
			try {
				let existingCustomer: any = null;
				try {
					// Tìm khách hàng theo email
					const result = await this.customerService.findAll(1, 100, customerData.email);
					existingCustomer = result.data.find((c) => c.email === customerData.email);
				} catch {
					existingCustomer = null;
				}
				if (existingCustomer) {
					this.logger.log(`Khách hàng "${customerData.name}" (email: ${existingCustomer.email}) đã tồn tại. Bỏ qua.`);
				} else {
					const created = await this.customerService.create(customerData);
					this.logger.log(`Đã seed thành công khách hàng: ${created.name} (ID: ${created.id})`);
				}
			} catch (error) {
				this.logger.error(`Lỗi khi seeding khách hàng "${customerData.name}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Quá trình seeding dữ liệu khách hàng đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả dữ liệu khách hàng...');
		const result = await this.customerService.findAll(1, 10000);
		for (const customer of result.data) {
			try {
				await this.customerService.remove(customer.id);
				this.logger.log(`Đã xóa khách hàng "${customer.name}".`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa khách hàng ID "${customer.id}": ${error.message}`);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả dữ liệu khách hàng.');
	}
}