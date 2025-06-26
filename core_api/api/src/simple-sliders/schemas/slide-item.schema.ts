// src/simple-sliders/schemas/slide-item.schema.ts
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema()
export class Image {
	@Prop({ required: true })
	url: string; // URL của ảnh

	@Prop()
	altText: string; // Alt text cho SEO
}

export const ImageSchema = SchemaFactory.createForClass(Image);

@Schema()
export class SlideItem extends Document {
	@Prop({ required: true })
	title: string;

	@Prop()
	link: string;

	@Prop()
	description: string;

	@Prop({ default: 0 })
	sortOrder: number;

	@Prop({ type: ImageSchema, required: true })
	image: Image; // Ảnh chính

	@Prop({ type: ImageSchema })
	mobileImage: Image; // Ảnh cho thiết bị di động

	@Prop()
	location: string; // Vị trí hiển thị (ví dụ: 'homepage', 'product-page')

	@Prop({ default: true })
	status: boolean; // Trạng thái của từng item
}

export const SlideItemSchema = SchemaFactory.createForClass(SlideItem);