import { CreateTopicsCategoryDto } from './dto/create-topics-category.dto';
import { UpdateTopicsCategoryDto } from './dto/update-topics-category.dto';
export declare class TopicsCategoryService {
    create(createTopicsCategoryDto: CreateTopicsCategoryDto): string;
    findAll(): string;
    findOne(id: number): string;
    update(id: number, updateTopicsCategoryDto: UpdateTopicsCategoryDto): string;
    remove(id: number): string;
}
