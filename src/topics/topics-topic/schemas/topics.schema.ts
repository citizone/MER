import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { TopicStatus, TopicCategory } from '@common/constants/topic';

export type TopicDocument = Topic & Document;

@Schema({ timestamps: true })
export class Topic {
	@Prop({ required: true, unique: true })
	id: string;

	@Prop({ required: true })
	title: string;

	@Prop({ required: true })
	description: string;

	@Prop({ type: String, enum: Object.values(TopicCategory), required: true })
	category: TopicCategory;

	@Prop({ type: String, enum: Object.values(TopicStatus), required: true })
	status: TopicStatus;

	@Prop({ required: true })
	createdBy: string;

	@Prop()
	tags?: string;

	@Prop()
	thumbnail?: string;
}

export const TopicSchema = SchemaFactory.createForClass(Topic);