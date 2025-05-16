import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type TopicDocument = Topic & Document;

@Schema({ timestamps: true })
export class Topic {
	@Prop({ required: true, unique: true })
	id: string;

	@Prop({ required: true, unique: true })
	title: string;

	@Prop()
	description: string;

	@Prop()
	category: string;

	@Prop()
	status: string;
}

export const TopicSchema = SchemaFactory.createForClass(Topic);