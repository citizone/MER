import { forwardRef, Module } from '@nestjs/common';
import { OrdersController } from '@ecommerce-orders/orders.controller';
import { OrdersService } from '@ecommerce-orders/orders.service';
import { CustomerModule } from '@ecommerce-customer/customer.module';
import { OrdersSeederService } from '@ecommerce-orders/seeders/orders.seeder';

@Module({
	imports: [
		forwardRef(() => CustomerModule), // Xử lý circular dependency
	],
	controllers: [OrdersController],
	providers: [
		OrdersService,
		OrdersSeederService, // Thêm OrdersSeederService
	],
	exports: [
		OrdersService,
		OrdersSeederService, // Export để sử dụng ở AppModule
	],
})
export class OrdersModule {
}