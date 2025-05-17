import { TopicsCategoryService } from './topics-category.service';
import { CreateTopicsCategoryDto } from './dto/create-topics-category.dto';
import { UpdateTopicsCategoryDto } from './dto/update-topics-category.dto';
export declare class TopicsCategoryController {
    private readonly topicsCategoryService;
    constructor(topicsCategoryService: TopicsCategoryService);
    create(createTopicsCategoryDto: CreateTopicsCategoryDto): string;
    findAll(): string;
    findOne(id: string): string;
    update(id: string, updateTopicsCategoryDto: UpdateTopicsCategoryDto): string;
    remove(id: string): string;
}
