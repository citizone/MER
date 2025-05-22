import { Module, forwardRef } from '@nestjs/common';
import { CustomerController } from '@ecommerce-customer/customer.controller';
import { CustomerService } from '@ecommerce-customer/customer.service';
import { CustomersSeederService } from '@ecommerce-customer/seeders/customers.seeder';
import { InvoiceModule } from '@ecommerce-invoices/invoice.module';
import { OrdersModule } from '@ecommerce-orders/orders.module';

@Module({
	imports: [
		forwardRef(() => InvoiceModule), // Xử lý circular dependency
		forwardRef(() => OrdersModule), // Xử lý circular dependency
	],
	controllers: [CustomerController],
	providers: [
		CustomerService,
		CustomersSeederService, // Thêm CustomersSeederService
	],
	exports: [
		CustomerService,
		CustomersSeederService, // Export để sử dụng ở AppModule
	],
})
export class CustomerModule {
}