import { Injectable, Logger } from '@nestjs/common';
import { InvoiceService } from '@ecommerce-invoices/invoice.service';
import { defaultInvoicesData } from '@ecommerce-invoices/data/default-invoices.data';

@Injectable()
export class InvoicesSeederService {
	private readonly logger = new Logger(InvoicesSeederService.name);

	constructor(private readonly invoiceService: InvoiceService) {
	}

	async seed() {
		this.logger.log('Bắt đầu quá trình seeding dữ liệu hóa đơn...');
		for (const invoiceData of defaultInvoicesData) {
			try {
				let existingInvoice: any = null;
				try {
					const result = await this.invoiceService.findAll(1, 100, invoiceData.customerId);
					existingInvoice = result.data.find((i) => i.customerId === invoiceData.customerId && i.invoiceDate.getTime() === invoiceData.invoiceDate.getTime());
				} catch {
					existingInvoice = null;
				}
				if (existingInvoice) {
					this.logger.log(`Hóa đơn cho khách hàng "${invoiceData.customerId}" (ngày: ${invoiceData.invoiceDate}) đã tồn tại. Bỏ qua.`);
				} else {
					const created = await this.invoiceService.create(invoiceData);
					this.logger.log(`Đã seed thành công hóa đơn: ${created.id} (Khách hàng: ${created.customerId})`);
				}
			} catch (error) {
				this.logger.error(`Lỗi khi seeding hóa đơn cho khách hàng "${invoiceData.customerId}": ${error.message}`, error.stack);
			}
		}
		this.logger.log('Quá trình seeding dữ liệu hóa đơn đã hoàn tất.');
	}

	async clear() {
		this.logger.log('Bắt đầu xóa tất cả dữ liệu hóa đơn...');
		const result = await this.invoiceService.findAll(1, 10000);
		for (const invoice of result.data) {
			try {
				await this.invoiceService.remove(invoice.id);
				this.logger.log(`Đã xóa hóa đơn "${invoice.id}".`);
			} catch (error) {
				this.logger.error(`Lỗi khi xóa hóa đơn ID "${invoice.id}": ${error.message}`);
			}
		}
		this.logger.log('Hoàn tất xóa tất cả dữ liệu hóa đơn.');
	}
}