import { Module } from '@nestjs/common';
import { ProductsService } from '@ecommerce-production/ecommerce-production.service';
import { ProductsController } from '@ecommerce-production/ecommerce-production.controller';
import { ProductsSeederService } from '@ecommerce-production/seeders/products.seeder'; // Thêm import

@Module({
	controllers: [ProductsController],
	providers: [
		ProductsService,
		ProductsSeederService, // Thêm vào providers
	],
	exports: [
		ProductsService,
		ProductsSeederService, // Thêm vào exports
	],
})
export class ProductsModule {
}
