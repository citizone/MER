import { ObjectId } from 'mongodb';
export declare class Topic {
    id: ObjectId;
    title: string;
    description: string;
    createdAt: Date;
    updatedAt: Date;
}
