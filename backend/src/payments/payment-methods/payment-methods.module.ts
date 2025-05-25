import { Module } from '@nestjs/common';
import { PaymentMethodsService } from '@payments-method/payment-methods.service';
import { PaymentMethodsController } from '@payments-method/payment-methods.controller';
import { PaymentMethodsSeederService } from '@payments-method/seeders/payment-methods.seeder'; // Sẽ tạo file này

@Module({
	controllers: [PaymentMethodsController],
	providers: [
		PaymentMethodsService,
		PaymentMethodsSeederService, // Thêm seeder service vào providers
	],
	exports: [
		PaymentMethodsService,       // Export service để các module khác có thể dùng (ví dụ: TransactionsModule)
		PaymentMethodsSeederService, // Export seeder service cho script seed chính
	],
})
export class PaymentMethodsModule {
}
