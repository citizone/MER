import { Module } from '@nestjs/common';
import { TopicCategoriesService } from '@topics-topics-category/categories.service';
import { TopicCategoriesController } from '@topics-topics-category/categories.controller';
import { TopicCategoriesSeederService } from '@topics-topics-category/seeders/topic-categories.seeder'; // Thêm import

@Module({
	controllers: [TopicCategoriesController],
	providers: [
		TopicCategoriesService,
		TopicCategoriesSeederService, // Thêm vào providers
	],
	exports: [
		TopicCategoriesService,
		TopicCategoriesSeederService, // Thêm vào exports
	],
})
export class TopicCategoriesModule {
}
