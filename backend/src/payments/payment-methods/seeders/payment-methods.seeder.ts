import { Injectable, Logger } from '@nestjs/common';
import { PaymentMethodsService } from '@payments-method/payment-methods.service';
import { defaultPaymentMethodsData } from '@payments-method/data/default-payment-methods.data';

@Injectable()
export class PaymentMethodsSeederService {
	private readonly logger = new Logger(PaymentMethodsSeederService.name);

	constructor(private readonly paymentMethodsService: PaymentMethodsService) {}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding phương thức thanh toán...');
		for (const methodData of defaultPaymentMethodsData) {
			try {
				const existingMethod = await this.paymentMethodsService.findOneByCode(methodData.code)
					.catch(() => null);
				if (existingMethod) {
					this.logger.log(`Phương thức thanh toán "${methodData.name}" (Code: ${methodData.code}) đã tồn tại. Bỏ qua.`);
				} else {
					const created = await this.paymentMethodsService.create(methodData);
					this.logger.log(`Đã seed thành công phương thức thanh toán: ${created.name} (Code: ${created.code})`);
				}
			} catch (error) {
				this.logger.error(`Lỗi khi seeding phương thức thanh toán "${methodData.name}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Quá trình seeding phương thức thanh toán đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả phương thức thanh toán...');
		const result = await this.paymentMethodsService.findAll(1, 1000);
		for (const method of result.data) {
			try {
				await this.paymentMethodsService.remove(method.id);
				this.logger.log(`Đã xóa phương thức thanh toán "${method.name}".`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa phương thức thanh toán ID "${method.id}": ${error.message}`);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả phương thức thanh toán.');
	}
}
