import { Module } from '@nestjs/common';
import { TagsService } from '@ecommerce-tags/tags.service';
import { TagsController } from '@ecommerce-tags/tags.controller';
import { TagsSeederService } from '@ecommerce-tags/seeders/tags.seeder'; // Thêm import

@Module({
	controllers: [TagsController],
	providers: [
		TagsService,
		TagsSeederService, // Thêm vào providers
	],
	exports: [
		TagsService,
		TagsSeederService, // Thêm vào exports
	],
})
export class TagsModule {
}
