// src/ads/ads/schemas/ads.schema.ts
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { AdsType } from '../../ads-type/schemas/ads-type.schema'; // Correct import path for AdsType Schema class

export type AdsDocument = HydratedDocument<Ads>;

export enum AdsLocation {
	HOME_PAGE_TOP = 'HOME_PAGE_TOP',
	SIDEBAR = 'SIDEBAR',
	PRODUCT_DETAIL = 'PRODUCT_DETAIL',
}

@Schema({ timestamps: true, collection: 'ads' })
export class Ads {
	@Prop({ required: true, unique: true })
	name: string;

	@Prop({ required: true, unique: true })
	key: string;

	@Prop({ default: 0 })
	sortOrder: number;

	// Reference to AdsType using ObjectId
	@Prop({ type: Types.ObjectId, ref: 'AdsType', required: true })
	adsType: Types.ObjectId; // This stores the ObjectId of the AdsType document

	@Prop()
	urlLink: string;

	@Prop({ default: false })
	openNewTab: boolean;

	@Prop()
	image: string;

	@Prop({ type: [String], default: [] })
	tableImages: string[];

	@Prop()
	mobileImage: string;

	@Prop({ enum: AdsLocation, default: null })
	location: AdsLocation;

	@Prop({ type: Date, default: null })
	expiredAt: Date;

	@Prop({ default: true })
	status: boolean;
}

export const AdsSchema = SchemaFactory.createForClass(Ads);