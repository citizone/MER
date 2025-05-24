import { Module } from '@nestjs/common';
import { TopicCategoriesService } from './categories.service';
import { TopicCategoriesController } from './categories.controller';
import { TopicCategoriesSeederService } from './seeders/topic-categories.seeder'; // Thêm import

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
export class TopicCategoriesModule {}
