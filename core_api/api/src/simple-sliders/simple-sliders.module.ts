// src/simple-sliders/simple-sliders.module.ts
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SimpleSlidersService } from './simple-sliders.service';
import { SimpleSlidersController } from './simple-sliders.controller';
import { SimpleSlider, SimpleSliderSchema } from './schemas/simple-slider.schema';
import { SimpleSlidersSeederService } from '@src/simple-sliders/seeders/simple-sliders.seeder';

@Module({
	imports: [
		MongooseModule.forFeature([{ name: SimpleSlider.name, schema: SimpleSliderSchema }]),
	],
	controllers: [SimpleSlidersController],
	providers: [SimpleSlidersService, SimpleSlidersSeederService],
	exports: [SimpleSlidersService, SimpleSlidersSeederService],
})
export class SimpleSlidersModule {
}