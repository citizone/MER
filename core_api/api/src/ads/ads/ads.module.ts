// src/ads/ads/ads.module.ts
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AdsService } from './ads.service';
import { AdsController } from './ads.controller';
import { Ads, AdsSchema } from './schemas/ads.schema'; // Correct import for Ads Schema
import { AdsTypeModule } from '../ads-type/ads-type.module'; // This path is correct.
import { AdsSeederService } from './seeders/ads.seeder';

@Module({
	imports: [
		MongooseModule.forFeature([{ name: Ads.name, schema: AdsSchema }]),
		AdsTypeModule,
	],
	controllers: [AdsController],
	providers: [
		AdsService,
		AdsSeederService,
	],
	exports: [AdsService, AdsSeederService],
})
export class AdsModule {}