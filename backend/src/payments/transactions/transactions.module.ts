import { Module } from '@nestjs/common';
import { TransactionsService } from '@payments-transaction/transactions.service';
import { TransactionsController } from '@payments-transaction/transactions.controller';
import { TransactionsSeederService } from '@payments-transaction/seeders/transactions.seeder'; // Thêm import
// import { OrdersModule } from '../../ecommerce/orders/orders.module';
// import { UsersModule } from '../../users/users.module';

@Module({
	imports: [
		// forwardRef(() => OrdersModule),
		// forwardRef(() => UsersModule),
	],
	controllers: [TransactionsController],
	providers: [
		TransactionsService,
		TransactionsSeederService, // Thêm vào providers
	],
	exports: [
		TransactionsService,
		TransactionsSeederService, // Thêm vào exports
	],
})
export class TransactionsModule {
}
