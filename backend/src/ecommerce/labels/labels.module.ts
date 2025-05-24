import { Module } from '@nestjs/common';
import { LabelsService } from '@ecommerce-labels/labels.service';
import { LabelsController } from '@ecommerce-labels/labels.controller';
import { LabelsSeederService } from '@ecommerce-labels/seeders/labels.seeder'; // Thêm import

@Module({
	controllers: [LabelsController],
	providers: [
		LabelsService,
		LabelsSeederService, // Thêm vào providers
	],
	exports: [
		LabelsService,
		LabelsSeederService, // Thêm vào exports
	],
})
export class LabelsModule {
}
