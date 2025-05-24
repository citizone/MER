import { forwardRef, Module } from '@nestjs/common';
import { FlashSalesService } from '@ecommerce-flash-sales/flash-sales.service';
import { FlashSalesController } from '@ecommerce-flash-sales/flash-sales.controller';
import { ProductsModule } from '@ecommerce-production/production.module';
import { FlashSalesSeederService } from '@ecommerce-flash-sales/seeders/flash-sales.seeder'; // Thêm import

@Module({
	imports: [
		forwardRef(() => ProductsModule),
	],
	controllers: [FlashSalesController],
	providers: [
		FlashSalesService,
		FlashSalesSeederService, // Thêm vào providers
	],
	exports: [
		FlashSalesService,
		FlashSalesSeederService, // Thêm vào exports
	],
})
export class FlashSalesModule {
}
