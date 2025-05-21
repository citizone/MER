import { Module } from '@nestjs/common';
import { AttributesService } from '@ecommerce-attributes/attributes.service';
import { AttributesController } from '@ecommerce-attributes/attributes.controller';
import { AttributesSeederService } from '@ecommerce-attributes/seeders/attributes.seeder'; // Thêm import

@Module({
	controllers: [AttributesController],
	providers: [
		AttributesService,
		AttributesSeederService, // Thêm vào providers
	],
	exports: [
		AttributesService,
		AttributesSeederService, // Thêm vào exports
	],
})
export class AttributesModule {
}
