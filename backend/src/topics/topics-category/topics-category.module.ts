import { Module } from '@nestjs/common';
import { TopicsCategoryService } from './topics-category.service';
import { TopicsCategoryController } from './topics-category.controller';

@Module({
  controllers: [TopicsCategoryController],
  providers: [TopicsCategoryService],
})
export class TopicsCategoryModule {}
