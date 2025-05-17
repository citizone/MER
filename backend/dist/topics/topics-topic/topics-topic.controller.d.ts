import { TopicsTopicService } from './topics-topic.service';
import { CreateTopicDto } from '@topics-topic/dto/create-topics-topic.dto';
import { UpdateTopicDto } from '@topics-topic/dto/update-topics-topic.dto';
import { GetTopicPageLimitDto } from '@topics-topic/dto/get-topic-page-limit.dto';
import { SearchTopicDto } from '@topics-topic/dto/search-topic.dto';
import { SuccessResponse } from '@common/interfaces/success-response.interface';
export declare const IS_PUBLIC_KEY = "isPublic";
export declare const Public: () => import("@nestjs/common").CustomDecorator<string>;
export declare class TopicsTopicController {
    private readonly topicsTopicService;
    constructor(topicsTopicService: TopicsTopicService);
    create(createTopicDto: CreateTopicDto): Promise<SuccessResponse>;
    findAll(): Promise<SuccessResponse>;
    getPageLimit(body: GetTopicPageLimitDto): Promise<SuccessResponse>;
    findOne(id: string): Promise<SuccessResponse>;
    update(id: string, updateTopicDto: UpdateTopicDto): Promise<SuccessResponse>;
    searchTopics(searchQuery: SearchTopicDto): Promise<SuccessResponse>;
    remove(id: string): Promise<SuccessResponse>;
}
