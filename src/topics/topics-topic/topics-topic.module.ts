import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { TopicsTopicService } from '@topics-topic/topics-topic.service';
import { TopicsTopicController } from '@topics-topic/topics-topic.controller';
import { Topic, TopicSchema } from '@topics-topic/schemas/topics.schema';

@Module({
	imports: [MongooseModule.forFeature([{ name: Topic.name, schema: TopicSchema }])],
	controllers: [TopicsTopicController],
	providers: [TopicsTopicService],
	exports: [TopicsTopicService],
})
export class TopicsTopicModule {
}