import { Module } from '@nestjs/common';
import { FaqCategoriesService } from '@faqs-categories/categories.service';
import { FaqCategoriesController } from '@faqs-categories/categories.controller';
import { FaqCategoriesSeederService } from '@faqs-categories/seeders/faq-categories.seeder'; // Thêm import

@Module({
  controllers: [FaqCategoriesController],
  providers: [
    FaqCategoriesService,
    FaqCategoriesSeederService, // Thêm vào providers
  ],
  exports: [
    FaqCategoriesService,
    FaqCategoriesSeederService, // Thêm vào exports
  ],
})
export class FaqCategoriesModule {}
