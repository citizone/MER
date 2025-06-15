import { Module } from '@nestjs/common';
import { CategoriesService } from '@ecommerce-category/categories.service';
import { CategoriesController } from '@ecommerce-category/categories.controller';
import { CategoriesSeederService } from '@ecommerce-category/seeders/categories.seeder';

@Module({
	controllers: [CategoriesController],
	providers: [
		CategoriesService,
		CategoriesSeederService, // <<< PHẢI CÓ Ở ĐÂY
	],
	exports: [
		CategoriesService,
		CategoriesSeederService, // Và ở đây nếu script seed.ts lấy từ AppModule
	],
})
export class CategoriesModule {
}