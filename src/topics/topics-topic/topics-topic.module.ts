import { Module } from '@nestjs/common';
import { TopicsTopicService } from './topics-topic.service';
import { TopicsTopicController } from './topics-topic.controller';

@Module({
  controllers: [TopicsTopicController],
  providers: [TopicsTopicService],
})
export class TopicsTopicModule {}
