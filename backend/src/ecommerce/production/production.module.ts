import { Module, forwardRef } from '@nestjs/common';
import { ProductsService } from '@ecommerce-production/production.service';
import { ProductsController } from '@ecommerce-production/production.controller';
import { ProductsSeederService } from '@ecommerce-production/seeders/products.seeder'; // Thêm import
import { CategoriesModule } from '@ecommerce-category/categories.module'; // QUAN TRỌNG: Import CategoriesModule
import { AttributesModule } from '@ecommerce-attributes/attributes.module';
import { ProductOptionsModule } from '@ecommerce/product-options/product-options.module';
import { TagsModule } from '@ecommerce-tags/tags.module';
import { LabelsModule } from '@ecommerce-labels/labels.module'; // <<< IMPORT ATTRIBUTESMODULE

let EcommerceTagsModule;

@Module({
	imports: [
		forwardRef(() => CategoriesModule),
		forwardRef(() => AttributesModule),
		forwardRef(() => ProductOptionsModule),
		forwardRef(() => TagsModule),
		forwardRef(() => LabelsModule), // <<< THÊM VÀO IMPORTS
	],
	controllers: [ProductsController],
	providers: [
		ProductsService,
		ProductsSeederService,
	],
	exports: [
		ProductsService,
		ProductsSeederService,
	],
})
export class ProductsModule {
}
