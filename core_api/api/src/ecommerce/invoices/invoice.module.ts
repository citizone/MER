import { forwardRef, Module } from '@nestjs/common';
import { InvoiceController } from '@ecommerce-invoices/invoice.controller';
import { InvoiceService } from '@ecommerce-invoices/invoice.service';
import { CustomerModule } from '@ecommerce-customer/customer.module';
import { InvoicesSeederService } from '@ecommerce-invoices/seeders/invoices.seeder';

@Module({
	imports: [
		forwardRef(() => CustomerModule), // Xử lý circular dependency
	],
	controllers: [InvoiceController],
	providers: [
		InvoiceService,
		InvoicesSeederService, // Thêm InvoicesSeederService
	],
	exports: [
		InvoiceService,
		InvoicesSeederService, // Export để sử dụng ở AppModule
	],
})
export class InvoiceModule {
}