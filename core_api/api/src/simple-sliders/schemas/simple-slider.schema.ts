// src/simple-sliders/schemas/simple-slider.schema.ts
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { SlideItem, SlideItemSchema } from './slide-item.schema';

@Schema({ timestamps: true })
export class SimpleSlider extends Document {
	@Prop({ required: true, unique: true })
	name: string;

	@Prop({ required: true, unique: true })
	key: string;

	@Prop({ default: 0 })
	sortOrder: number;

	@Prop()
	description: string;

	@Prop({ default: true })
	status: boolean; // Trạng thái: true (hoạt động), false (không hoạt động)

	@Prop({ type: [SlideItemSchema], default: [] })
	slideItems: SlideItem[];

	// Meta Keys cho SEO
	@Prop()
	metaTitle: string;

	@Prop()
	metaDescription: string;

	@Prop()
	metaKeywords: string;
}

export const SimpleSliderSchema = SchemaFactory.createForClass(SimpleSlider);