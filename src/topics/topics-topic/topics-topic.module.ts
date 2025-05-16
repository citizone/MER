import { Module } from '@nestjs/common';
import { TopicsService } from '@topics-topic/topics-topic.service';
import { TopicsController } from '@topics-topic/topics-topic.controller';
import { Topic, TopicSchema } from '@topics-topic/schemas/topics.schema';
import { MongooseModule } from '@nestjs/mongoose';


@Module({
	imports: [
		MongooseModule.forFeature([{ name: Topic.name, schema: TopicSchema }]),
	],
	providers: [TopicsService],
	controllers: [TopicsController],
})
export class TopicsModule {
}