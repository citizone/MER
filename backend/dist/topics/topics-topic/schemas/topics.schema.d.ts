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
export declare const TopicSchema: import("mongoose").Schema<Topic, import("mongoose").Model<Topic, any, any, any, Document<unknown, any, Topic, any> & Topic & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Topic, Document<unknown, {}, import("mongoose").FlatRecord<Topic>, {}> & import("mongoose").FlatRecord<Topic> & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}>;
