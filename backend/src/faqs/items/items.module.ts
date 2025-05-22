import { Module, forwardRef } from '@nestjs/common';
import { FaqItemsService } from '@faqs-items/items.service';
import { FaqItemsController } from '@faqs-items/items.controller';
import { FaqCategoriesModule } from '@faqs-categories/categories.module';
import { FaqItemsSeederService } from '@faqs-items/seeders/faq-items.seeder'; // Thêm import

@Module({
	imports: [
		forwardRef(() => FaqCategoriesModule),
	],
	controllers: [FaqItemsController],
	providers: [
		FaqItemsService,
		FaqItemsSeederService, // Thêm vào providers
	],
	exports: [
		FaqItemsService,
		FaqItemsSeederService, // Thêm vào exports
	],
})
export class FaqItemsModule {
}
