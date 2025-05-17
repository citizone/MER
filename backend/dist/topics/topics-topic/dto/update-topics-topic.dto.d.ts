import { TopicStatus, TopicCategory } from '@common/constants/topic';
export declare class UpdateTopicDto {
    title?: string;
    description?: string;
    category?: TopicCategory;
    status?: TopicStatus;
    tags?: string;
    thumbnail?: string;
}
