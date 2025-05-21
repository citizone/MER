import { Module, forwardRef } from '@nestjs/common';
import { ProductsService } from '@ecommerce-production/ecommerce-production.service';
import { ProductsController } from '@ecommerce-production/ecommerce-production.controller';
import { ProductsSeederService } from '@ecommerce-production/seeders/products.seeder'; // Thêm import
import { CategoriesModule } from '@ecommerce-category/categories.module'; // QUAN TRỌNG: Import CategoriesModule

@Module({
	controllers: [ProductsController],
	providers: [
		ProductsService,
		ProductsSeederService,
	],
	exports: [
		ProductsService,
		ProductsSeederService,
	],
	imports: [
		forwardRef(() => CategoriesModule),
	],
})
export class ProductsModule {
}
