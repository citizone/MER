import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type TopicDocument = Topic & Document;

@Schema({ timestamps: true })
export class Topic {
	@Prop({ required: true, unique: true })
	id: string;

	@Prop({ required: true })
	title: string;

	@Prop({ required: true })
	description: string;

	@Prop({ required: true })
	category: string;

	@Prop({ required: true })
	status: string;
}

export const TopicSchema = SchemaFactory.createForClass(Topic);