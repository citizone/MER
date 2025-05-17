import { TopicStatus, TopicCategory } from '@common/constants/topic';
export declare class CreateTopicDto {
    title: string;
    description: string;
    category: TopicCategory;
    status: TopicStatus;
    createdBy: string;
    tags?: string;
    thumbnail?: string;
}
