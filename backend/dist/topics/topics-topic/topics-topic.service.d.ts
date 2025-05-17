import { Model } from 'mongoose';
import { CreateTopicDto } from '@topics-topic/dto/create-topics-topic.dto';
import { UpdateTopicDto } from '@topics-topic/dto/update-topics-topic.dto';
import { SearchTopicDto } from '@topics-topic/dto/search-topic.dto';
import { Topic, TopicDocument } from '@topics-topic/schemas/topics.schema';
export declare class TopicsTopicService {
    private topicModel;
    constructor(topicModel: Model<TopicDocument>);
    private checkTopicExists;
    private checkTitleAvailability;
    create(createTopicDto: CreateTopicDto): Promise<Topic>;
    getAll(): Promise<{
        data: Topic[];
        meta: {
            total: number;
        };
    }>;
    getTopicPageLimit(page?: number, limit?: number, condition?: string): Promise<{
        data: Topic[];
        meta: {
            total: number;
            page: number;
            limit: number;
            totalPages: number;
        };
    }>;
    searchTopics(query: SearchTopicDto): Promise<{
        data: Topic[];
        meta: {
            total: number;
            page: number;
            limit: number;
        };
    }>;
    findOne(id: string): Promise<Topic>;
    update(id: string, updateTopicDto: UpdateTopicDto): Promise<Topic>;
    remove(id: string): Promise<Topic>;
}
