// src/ads/ads-type/schemas/ads-type.schema.ts
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { RelationOptions } from 'typeorm';

export type AdsTypeDocument = HydratedDocument<AdsType>;

@Schema({ timestamps: true, collection: 'ads_types' })
export class AdsType {
	// Mongoose automatically handles _id for primary key

	@Prop({ required: true, unique: true })
	name: string;

	@Prop({ required: true, unique: true })
	key: string;

	@Prop({ default: 0 })
	sortOrder: number;

	@Prop({ default: true })
	status: boolean;
	ads: boolean | true;
}

// Ensure the schema variable name matches the class name + 'Schema'
export const AdsTypeSchema = SchemaFactory.createForClass(AdsType);