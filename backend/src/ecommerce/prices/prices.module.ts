import { forwardRef, Module } from '@nestjs/common';
import { PricesService } from '@ecommerce-prices/prices.service';
import { PricesController } from '@ecommerce-prices/prices.controller';
import { ProductsModule } from '@ecommerce-production/production.module';
import { CategoriesModule as EcommerceCategoriesModule } from '@ecommerce-category/categories.module';
import { PricesSeederService } from '@ecommerce-prices/seeders/prices.seeder'; // Thêm import

@Module({
	imports: [
		forwardRef(() => ProductsModule),
		forwardRef(() => EcommerceCategoriesModule), // Cần nếu PricesService có logic liên quan đến Categories
	],
	controllers: [PricesController],
	providers: [
		PricesService,
		PricesSeederService, // Thêm vào providers
	],
	exports: [
		PricesService,
		PricesSeederService, // Thêm vào exports
	],
})
export class PricesModule {
}
