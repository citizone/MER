// src/ads/ads-type/ads-type.module.ts
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AdsTypeService } from './ads-type.service';
import { AdsTypeController } from './ads-type.controller';
import { AdsTypeSeederService } from './seeders/ads-type.seeder';
// Correct import: Use AdsType and AdsTypeSchema (if the schema file exports it correctly)
import { AdsType, AdsTypeSchema } from './schemas/ads-type.schema'; // THIS IMPORT MUST BE CORRECT!

@Module({
	imports: [
		MongooseModule.forFeature([{ name: AdsType.name, schema: AdsTypeSchema }]),
	],
	controllers: [AdsTypeController],
	providers: [
		AdsTypeService,
		AdsTypeSeederService,
	],
	exports: [AdsTypeService, AdsTypeSeederService],
})
export class AdsTypeModule {}