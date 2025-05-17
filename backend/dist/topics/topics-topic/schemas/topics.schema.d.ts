import { Document } from 'mongoose';
import { TopicStatus, TopicCategory } from '@common/constants/topic';
export type TopicDocument = Topic & Document;
export declare class Topic {
    id: string;
    title: string;
    description: string;
    category: TopicCategory;
    status: TopicStatus;
    createdBy: string;
    tags?: string;
    thumbnail?: string;
}
export declare const TopicSchema: any;
