import { Module } from '@nestjs/common';
import { BlogCategoriesService } from '@blogs-categories/categories.service';
import { BlogCategoriesController } from '@blogs-categories/categories.controller';
import { BlogCategoriesSeederService } from '@blogs-categories/seeders/blog-categories.seeder'; // Thêm import

@Module({
	controllers: [BlogCategoriesController],
	providers: [
		BlogCategoriesService,
		BlogCategoriesSeederService, // Thêm vào providers
	],
	exports: [
		BlogCategoriesService,
		BlogCategoriesSeederService, // Thêm vào exports
	],
})
export class BlogCategoriesModule {
}
