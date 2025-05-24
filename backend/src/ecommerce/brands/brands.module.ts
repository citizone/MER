import { Module } from '@nestjs/common';
import { BrandsService } from '@ecommerce-brands/brands.service';
import { BrandsController } from '@ecommerce-brands/brands.controller';
import { BrandsSeederService } from '@ecommerce-brands/seeders/brands.seeder'; // Thêm import

@Module({
	// imports: [], // Thêm ProductsModule nếu BrandsService cần nó (ví dụ: để đếm số sản phẩm theo brand)
	controllers: [BrandsController],
	providers: [
		BrandsService,
		BrandsSeederService, // Thêm vào providers
	],
	exports: [
		BrandsService, // Export service để ProductsModule có thể sử dụng
		BrandsSeederService, // Thêm vào exports
	],
})
export class BrandsModule {
}
