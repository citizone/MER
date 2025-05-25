import { Module } from '@nestjs/common';
import { PaymentLogsService } from '@payments-logs/payment-logs.service';
import { PaymentLogsController } from '@payments-logs/payment-logs.controller';
import { PaymentLogsSeederService } from '@payments-logs/seeders/payment-logs.seeder';

// import { TransactionsModule } from '../transactions/transactions.module'; // Nếu cần inject TransactionsService

@Module({
	imports: [
		// forwardRef(() => TransactionsModule), // Nếu PaymentLogsService cần populate Transaction info
	],
	controllers: [PaymentLogsController],
	providers: [
		PaymentLogsService,
		PaymentLogsSeederService,
	],
	exports: [
		PaymentLogsService, // Export nếu các service khác cần ghi log trực tiếp
		PaymentLogsSeederService,
	],
})
export class PaymentLogsModule {
}
